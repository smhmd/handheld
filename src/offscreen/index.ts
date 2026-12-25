import { type Button } from "../pad/buttons.ts";
import { PadReader } from "../pad/reader.ts";
import {
  type OffscreenPush,
  type OffscreenReport,
  type TabAction,
  type VoiceEvent,
} from "../shared/messages.ts";
import { DEFAULT_SETTINGS } from "../shared/settings.ts";

function report(message: OffscreenReport): void {
  void chrome.runtime.sendMessage(message);
}

// Voice

let recognition: SpeechRecognition | null = null;

function send(event: VoiceEvent): void {
  report({ to: "worker", type: "voice-event", event });
}

const FAILURES: Partial<Record<string, "permission" | "network" | "silence">> = {
  "not-allowed": "permission",
  "service-not-allowed": "permission",
  "audio-capture": "permission",
  network: "network",
  "no-speech": "silence",
};

function listen(lang: string): void {
  recognition?.abort();
  const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Recognition) {
    send({ type: "failed", reason: "unavailable" });
    return;
  }
  const session = new Recognition();
  let failed = false;
  recognition = session;
  session.lang = lang;
  session.interimResults = true;
  session.addEventListener("start", () => send({ type: "listening" }));
  session.addEventListener("result", ({ results, resultIndex }) => {
    for (const result of Array.from(results).slice(resultIndex)) {
      send({ type: "text", text: result[0]?.transcript.trim() ?? "", final: result.isFinal });
    }
  });
  session.addEventListener("error", ({ error }) => {
    // Stopping on purpose is not a failure.
    if (error !== "aborted") {
      failed = true;
      send({ type: "failed", reason: FAILURES[error] ?? "unavailable" });
    }
  });
  session.addEventListener("end", () => {
    if (recognition === session) {
      recognition = null;
      if (!failed) {
        send({ type: "ended" });
      }
    }
  });
  session.start();
}

// Rescue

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
  switch (message.type) {
    case "voice-start":
      listen(message.lang);
      break;
    case "voice-stop":
      recognition?.stop();
      break;
    case "rescue":
      setRescue(message.on);
      break;
  }
});
