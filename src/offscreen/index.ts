import { type PadState } from "../pad/reader.ts";
import {
  PORT,
  type Front,
  type OffscreenPush,
  type OffscreenReport,
  type TabAction,
} from "../shared/messages.ts";
import { Rescue } from "./rescue.ts";

/** Animation frames do not run here, so this polls on a timer. */
const READ_MS = 4;

function report(message: OffscreenReport): void {
  void chrome.runtime.sendMessage(message);
}

const ports = new Map<number, chrome.runtime.Port>();
let front: Front | null = null;
let rescue: Rescue | null = null;
let last = "";

function snapshot(): PadState[] {
  return [...navigator.getGamepads()]
    .filter((pad) => pad !== null)
    .map(({ id, index, connected, axes, buttons }) => ({
      id,
      index,
      connected,
      axes: axes.map((axis) => Math.round(axis * 100) / 100),
      buttons: buttons.map(({ pressed, touched, value }) => ({
        pressed,
        touched,
        value: Math.round(value * 100) / 100,
      })),
    }));
}

function read(): void {
  if (!front) {
    return;
  }
  const pads = snapshot();
  if (front.isRestricted) {
    rescue?.read(pads, performance.now());
    return;
  }
  const next = JSON.stringify(pads);
  const port = ports.get(front.tabId);
  if (port && next !== last) {
    last = next;
    port.postMessage(pads);
  }
}

chrome.runtime.onConnect.addListener((port) => {
  const tabId = port.sender?.tab?.id;
  if (port.name !== PORT || tabId === undefined) {
    return;
  }
  ports.set(tabId, port);
  last = "";
  port.onDisconnect.addListener(() => {
    if (ports.get(tabId) === port) {
      ports.delete(tabId);
    }
  });
});

chrome.runtime.onMessage.addListener((message: OffscreenPush) => {
  if (message.to !== "offscreen") {
    return;
  }
  if (
    message.front?.tabId !== front?.tabId ||
    message.front?.isRestricted !== front?.isRestricted
  ) {
    if (front) {
      ports.get(front.tabId)?.postMessage([]);
    }
    last = "";
    rescue = new Rescue(
      (action: TabAction) => report({ to: "worker", type: "rescue-action", action }),
      performance.now(),
      message.settings,
    );
  }
  ({ front } = message);
});

setInterval(read, READ_MS);
report({ to: "worker", type: "reader-started" });
