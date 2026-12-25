import {
  type OffscreenReport,
  type Push,
  type Request,
  type VoiceEvent,
} from "../shared/messages.ts";
import { find, readLibrary } from "./library.ts";
import { releaseOffscreen, acquireOffscreen } from "./offscreen.ts";
import { runTabAction } from "./tabs.ts";

type Sender = chrome.runtime.MessageSender;

/** How long after the last pad use another page still starts with its focus showing. */
const RESUME_MS = 60_000;

/** Frames that have introduced themselves but not yet been matched to an <iframe>. */
const announced = new Map<string, { tabId: number; frameId: number }>();
let voiceTab: number | null = null;

async function push(tabId: number, frameId: number, message: Push): Promise<unknown> {
  try {
    return await chrome.tabs.sendMessage<Push, unknown>(tabId, message, { frameId });
  } catch {
    // The frame has gone away.
    return null;
  }
}

async function readSession(): Promise<{ awakeAt: number; padId: string }> {
  const { awakeAt, padId } = await chrome.storage.session.get(["awakeAt", "padId"]);
  return {
    awakeAt: typeof awakeAt === "number" ? awakeAt : 0,
    padId: typeof padId === "string" ? padId : "",
  };
}

async function answer(message: Request, { tab, frameId = 0 }: Sender): Promise<unknown> {
  const tabId = tab?.id;
  switch (message.type) {
    case "hello": {
      const { awakeAt, padId } = await readSession();
      return { awake: Date.now() - awakeAt < RESUME_MS, padId };
    }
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
    case "voice-start":
      voiceTab = tabId ?? null;
      await acquireOffscreen("voice", { to: "offscreen", type: "voice-start", lang: message.lang });
      return null;
    case "voice-stop":
      await chrome.runtime.sendMessage({ to: "offscreen", type: "voice-stop" });
      return null;
    default:
      return tab === undefined ? false : (await chrome.windows.get(tab.windowId)).focused;
  }
}

async function onVoiceEvent(event: VoiceEvent): Promise<void> {
  if (voiceTab !== null) {
    await push(voiceTab, 0, { to: "frame", type: "voice", event });
  }
  if (event.type === "ended" || event.type === "failed") {
    voiceTab = null;
    await releaseOffscreen("voice", { to: "offscreen", type: "voice-stop" });
  }
}

chrome.runtime.onMessage.addListener(
  (message: Request | OffscreenReport, sender, reply: (value: unknown) => void) => {
    if (message.to !== "worker") {
      return false;
    }
    if (message.type === "voice-event") {
      void onVoiceEvent(message.event);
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
  // An empty tab turns into the start page instead of getting one beside it.
  if (action.type === "new" && tab?.id !== undefined && tab.url?.startsWith("chrome://newtab")) {
    await chrome.tabs.update(tab.id, { url: chrome.runtime.getURL("start.html") });
    return;
  }
  await runTabAction(action, tab);
}

async function applyRescue(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab && isRestricted(tab.pendingUrl ?? tab.url ?? "")) {
    await acquireOffscreen("rescue", { to: "offscreen", type: "rescue", on: true });
  } else {
    await releaseOffscreen("rescue", { to: "offscreen", type: "rescue", on: false });
  }
}

let rescueQueue = Promise.resolve();

/** One at a time, or switching tabs quickly could leave it in the state of an earlier tab. */
function updateRescue(): void {
  rescueQueue = rescueQueue.then(applyRescue).catch(() => {});
}

// Chrome opens on its own new tab page, so this has to work before any website has.
chrome.runtime.onStartup.addListener(() => updateRescue());
chrome.runtime.onInstalled.addListener(() => updateRescue());
chrome.tabs.onActivated.addListener(() => updateRescue());
chrome.windows.onFocusChanged.addListener(() => updateRescue());
chrome.tabs.onUpdated.addListener((_tabId, { url }, { active }) => {
  if (url !== undefined && active) {
    updateRescue();
  }
});
