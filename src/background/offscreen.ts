import { type OffscreenPush } from "../shared/messages.ts";

/** One document serves both voice and rescue, and closes when neither needs it. */

const users = new Set<"voice" | "rescue">();
let opening: Promise<void> | null = null;

async function open(): Promise<void> {
  if (await chrome.offscreen.hasDocument()) {
    return;
  }
  opening ??= chrome.offscreen
    .createDocument({
      url: "offscreen.html",
      reasons: ["USER_MEDIA"],
      justification: "Listens for voice typing, and reads the controller on browser pages.",
    })
    .finally(() => {
      opening = null;
    });
  await opening;
}

export async function acquireOffscreen(
  user: "voice" | "rescue",
  message: OffscreenPush,
): Promise<void> {
  users.add(user);
  await open();
  await chrome.runtime.sendMessage(message);
}

export async function releaseOffscreen(
  user: "voice" | "rescue",
  message: OffscreenPush,
): Promise<void> {
  users.delete(user);
  if (!(await chrome.offscreen.hasDocument())) {
    return;
  }
  if (users.size === 0) {
    await chrome.offscreen.closeDocument();
  } else {
    await chrome.runtime.sendMessage(message);
  }
}
