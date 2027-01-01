import { type Push, type Request } from "../shared/messages.ts";
import { isRestricted } from "./front.ts";
import { find, readLibrary } from "./library.ts";
import { copyLog, logStatus, pushLog, startLog, stopLog } from "./log.ts";
import { act, notePad, refreshSession, startSession } from "./pad.ts";
import { runTabAction } from "./tabs.ts";

type Sender = chrome.runtime.MessageSender;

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

async function answer(message: Request, { tab, frameId = 0 }: Sender): Promise<unknown> {
  const tabId = tab?.id;
  switch (message.type) {
    case "session":
      await refreshSession();
      return true;
    case "act":
      return act(message.action);
    case "pad-used":
      return notePad(message.padId);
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
      return tab ? runTabAction(message.action, tab) : null;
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
      return null;
  }
}

chrome.runtime.onMessage.addListener(
  (message: Request, sender, reply: (value: unknown) => void) => {
    if (message.to !== "worker") {
      return false;
    }
    answer(message, sender).then(reply, () => reply(null));
    return true;
  },
);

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

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") {
    void chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  }
  void reinjectOpenTabs();
});
startSession();
