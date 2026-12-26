import { type OffscreenPush } from "../shared/messages.ts";

/** Keeps one offscreen document open while browser-page rescue is active (Chromium only). */

let active = false;
let opening: Promise<void> | null = null;

function supported(): boolean {
  return "offscreen" in chrome && chrome.offscreen !== undefined;
}

async function open(): Promise<void> {
  if (await chrome.offscreen.hasDocument()) {
    return;
  }
  opening ??= chrome.offscreen
    .createDocument({
      url: "offscreen.html",
      reasons: ["DOM_SCRAPING"],
      justification: "Reads the controller on browser pages where content scripts cannot run.",
    })
    .finally(() => {
      opening = null;
    });
  await opening;
}

export async function acquireOffscreen(message: OffscreenPush): Promise<void> {
  if (!supported()) {
    return;
  }
  active = true;
  await open();
  await chrome.runtime.sendMessage(message);
}

export async function releaseOffscreen(): Promise<void> {
  if (!supported()) {
    return;
  }
  active = false;
  if (!active && (await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.closeDocument();
  }
}
