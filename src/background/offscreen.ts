import { type OffscreenPush } from "../shared/messages.ts";
import { loadSettings } from "../shared/settings.ts";

/** Keeps one offscreen document open while browser-page rescue is active (Chromium only). */

let active = false;
let opening: Promise<void> | null = null;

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
  if (IS_FIREFOX) {
    return;
  }
  active = true;
  await open();
  const { deadzone, swapConfirm, holdTime } = await loadSettings();
  await chrome.runtime.sendMessage({ ...message, settings: { deadzone, swapConfirm, holdTime } });
}

export async function releaseOffscreen(): Promise<void> {
  if (IS_FIREFOX) {
    return;
  }
  active = false;
  if (!active && (await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.closeDocument();
  }
}
