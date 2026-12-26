import { isLogSession, LOG_KEY, type LogEntryInput } from "./log.ts";
import { ask } from "./messages.ts";

let recording = false;
let watching = false;

/** Zero overhead when recording is off or in production builds. */
export function isLogging(): boolean {
  return import.meta.env.MODE !== "production" && recording;
}

export function watchLogRecording(): void {
  if (import.meta.env.MODE === "production" || watching) {
    return;
  }
  watching = true;
  void ask("log-status", {}).then((status) => {
    recording = status?.recording === true;
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    const change = changes[LOG_KEY];
    if (area === "session" && change) {
      recording = isLogSession(change.newValue) && change.newValue.recording;
    }
  });
}

export function emitLog(input: LogEntryInput): void {
  if (!isLogging()) {
    return;
  }
  void ask("log-push", {
    entry: {
      page: location.href,
      viewport: `${innerWidth}x${innerHeight}`,
      ...input,
    },
  });
}
