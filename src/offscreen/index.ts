import { type Button } from "../pad/buttons.ts";
import { PadReader } from "../pad/reader.ts";
import { type OffscreenPush, type OffscreenReport, type TabAction } from "../shared/messages.ts";
import { DEFAULT_SETTINGS } from "../shared/settings.ts";

function report(message: OffscreenReport): void {
  void chrome.runtime.sendMessage(message);
}

const RESCUE: Partial<Record<Button, TabAction>> = {
  a: { type: "new" },
  lb: { type: "previous" },
  rb: { type: "next" },
  b: { type: "close" },
  y: { type: "new" },
  menu: { type: "new" },
};

let timer = 0;

/** Animation frames do not run here, so this polls on a timer. */
function setRescue(on: boolean): void {
  clearInterval(timer);
  if (!on) {
    return;
  }
  const reader = new PadReader(performance.now());
  timer = window.setInterval(() => {
    const frame = reader.read(navigator.getGamepads(), performance.now(), {
      deadzone: DEFAULT_SETTINGS.deadzone,
      swapConfirm: false,
    });
    for (const button of frame?.pressed ?? []) {
      const action = RESCUE[button];
      if (action) {
        report({ to: "worker", type: "rescue-action", action });
      }
    }
  }, 40);
}

chrome.runtime.onMessage.addListener((message: OffscreenPush) => {
  if (message.to !== "offscreen") {
    return;
  }
  setRescue(message.on);
});
