import {
  type OffscreenReport,
  type PadSession,
  type Push,
  type Request,
} from "../shared/messages.ts";
import { find, readLibrary } from "./library.ts";
import { copyLog, logStatus, pushLog, startLog, stopLog } from "./log.ts";
import { releaseOffscreen, acquireOffscreen } from "./offscreen.ts";
import { runTabAction } from "./tabs.ts";

type Sender = chrome.runtime.MessageSender;

/** How long after the last pad use another page still starts with its focus showing. */
const RESUME_MS = 60_000;
/** How long the next page has to show up for a hold that closed a tab to go on there. */
const CLOSING_MS = 2000;

/** Frames that have introduced themselves but not yet been matched to an <iframe>. */
const announced = new Map<string, { tabId: number; frameId: number }>();

async function push(tabId: number, frameId: number, message: Push): Promise<unknown> {
  try {
    return await chrome.tabs.sendMessage<Push, unknown>(tabId, message, { frameId });
  } catch {
    // The frame has gone away.
    return null;
  }
}

async function readSession(): Promise<PadSession> {
  const { awakeAt, padId, closedAt, hasCursor } = await chrome.storage.session.get([
    "awakeAt",
    "padId",
    "closedAt",
    "hasCursor",
  ]);
  const isWithin = (since: unknown, ms: number): boolean =>
    typeof since === "number" && Date.now() - since < ms;
  return {
    awake: isWithin(awakeAt, RESUME_MS),
    padId: typeof padId === "string" ? padId : "",
    isClosing: isWithin(closedAt, CLOSING_MS),
    hasCursor: hasCursor === true,
  };
}

async function answer(message: Request, { tab, frameId = 0 }: Sender): Promise<unknown> {
  const tabId = tab?.id;
  switch (message.type) {
    case "hello":
      return readSession();
    case "cursor":
      await chrome.storage.session.set({ hasCursor: message.on });
      return null;
    case "awake":
      await chrome.storage.session.set({
        awakeAt: message.awake ? Date.now() : 0,
        padId: message.padId,
      });
      return null;
    case "announce-frame":
      if (tabId !== undefined) {
        announced.set(message.nonce, { tabId, frameId });
      }
      return null;
    case "resolve-frame": {
      const frame = announced.get(message.nonce);
      announced.delete(message.nonce);
      return frame && frame.tabId === tabId ? frame.frameId : null;
    }
    case "frame-command":
      return tabId === undefined
        ? null
        : await push(tabId, message.frameId, {
            to: "frame",
            type: "command",
            command: message.command,
          });
    case "frame-event":
      if (tabId !== undefined) {
        await push(tabId, 0, { to: "frame", type: "event", frameId, event: message.event });
      }
      return null;
    case "tab":
      return runTabAction(message.action, tab);
    case "library":
      return readLibrary(tab?.windowId);
    case "find":
      return find(message.query);
    case "load-overlays":
      if (tabId !== undefined) {
        await chrome.scripting.executeScript({
          target: { tabId, frameIds: [0] },
          files: ["overlays.js"],
        });
      }
      return null;
    case "log-status":
      return import.meta.env.MODE !== "production" ? logStatus() : { recording: false, count: 0 };
    case "log-start":
      return import.meta.env.MODE !== "production" ? startLog() : { recording: false, count: 0 };
    case "log-stop":
      return import.meta.env.MODE !== "production"
        ? stopLog()
        : { status: { recording: false, count: 0 }, text: "" };
    case "log-copy":
      return import.meta.env.MODE !== "production" ? copyLog() : { text: "" };
    case "log-push":
      if (import.meta.env.MODE !== "production") {
        await pushLog(message.entry);
      }
      return null;
    default:
      // Of two tabs shown side by side, only one is active.
      return tab?.active === true && (await chrome.windows.get(tab.windowId)).focused;
  }
}

chrome.runtime.onMessage.addListener(
  (message: Request | OffscreenReport, sender, reply: (value: unknown) => void) => {
    if (message.to !== "worker") {
      return false;
    }
    if (message.type === "rescue-action") {
      void rescue(message.action);
      return false;
    }
    answer(message, sender).then(reply, () => reply(null));
    return true;
  },
);

// Rescue: browser pages and the store do not allow content scripts, so a controller would be
// stuck there.

function isRestricted(url: string): boolean {
  return (
    (!/^(https?|file|about|data|blob):/.test(url) && !url.startsWith(chrome.runtime.getURL(""))) ||
    /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore)/.test(url)
  );
}

async function rescue(action: Parameters<typeof runTabAction>[0]): Promise<void> {
  const window = await chrome.windows.getLastFocused({ populate: true });
  if (!window.focused) {
    return;
  }
  const tab = window.tabs?.find(({ active }) => active);
  if (!tab || !isRestricted(tab.pendingUrl ?? tab.url ?? "")) {
    // Its own page reads the pad by now, and would do the same once more.
    return;
  }
  // An empty tab turns into the start page instead of getting one beside it.
  if (action.type === "new" && tab.id !== undefined && tab.url?.startsWith("chrome://newtab")) {
    await chrome.tabs.update(tab.id, { url: chrome.runtime.getURL("start.html") });
    return;
  }
  await runTabAction(action, tab);
}

async function applyRescue(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab && isRestricted(tab.pendingUrl ?? tab.url ?? "")) {
    await acquireOffscreen({ to: "offscreen", type: "rescue", on: true });
  } else {
    await releaseOffscreen();
  }
}

let rescueQueue = Promise.resolve();

/** One at a time, or switching tabs quickly could leave it in the state of an earlier tab. */
function updateRescue(): void {
  rescueQueue = rescueQueue.then(applyRescue).catch(() => {});
}

/** Re-injects content scripts into already-open tabs after an install or extension reload. */
async function reinjectOpenTabs(): Promise<void> {
  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
  await Promise.allSettled(
    tabs.map(async (tab) => {
      if (tab.id === undefined || isRestricted(tab.url ?? "")) {
        return;
      }
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        files: ["page.js"],
        world: "MAIN",
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        files: ["content.js"],
      });
    }),
  );
}

// Chrome opens on its own new tab page, so this has to work before any website has.
chrome.runtime.onStartup.addListener(() => updateRescue());
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") {
    void chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  }
  updateRescue();
  void reinjectOpenTabs();
});
chrome.tabs.onActivated.addListener(() => updateRescue());
chrome.windows.onFocusChanged.addListener(() => updateRescue());
chrome.tabs.onUpdated.addListener((_tabId, { url }, { active }) => {
  if (url !== undefined && active) {
    updateRescue();
  }
});
