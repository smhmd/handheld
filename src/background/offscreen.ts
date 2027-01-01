import { type Front, type OffscreenPush } from "../shared/messages.ts";
import { type Settings } from "../shared/settings.ts";

/** The document that reads the controller for every page. Chromium only. */

let opening: Promise<void> | null = null;

async function open(): Promise<void> {
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["DOM_SCRAPING"],
      justification: "Reads the controller, which pages may not allow or may not be able to.",
    });
  }
}

export function openReader(): Promise<void> {
  if (IS_FIREFOX) {
    return Promise.resolve();
  }
  opening ??= open().finally(() => {
    opening = null;
  });
  return opening;
}

export async function tellReader(front: Front | null, settings: Settings): Promise<void> {
  if (IS_FIREFOX) {
    return;
  }
  const message: OffscreenPush = { to: "offscreen", front, settings };
  await chrome.runtime.sendMessage(message);
}
