import { type OffscreenPush, type OffscreenReport, type TabAction } from "../shared/messages.ts";
import { Rescue } from "./rescue.ts";

function report(action: TabAction): void {
  const message: OffscreenReport = { to: "worker", type: "rescue-action", action };
  void chrome.runtime.sendMessage(message);
}

let timer = 0;

/** Animation frames do not run here, so this polls on a timer. */
function setRescue({ on, settings }: OffscreenPush): void {
  clearInterval(timer);
  if (!on) {
    return;
  }
  const rescue = new Rescue(report, performance.now(), settings);
  timer = window.setInterval(() => {
    rescue.read(navigator.getGamepads(), performance.now());
  }, 40);
}

chrome.runtime.onMessage.addListener((message: OffscreenPush) => {
  if (message.to === "offscreen") {
    setRescue(message);
  }
});
