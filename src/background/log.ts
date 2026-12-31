import {
  appendEntry,
  emptyLogSession,
  isLogSession,
  LOG_KEY,
  RECORDING_KEY,
  renderLog,
  type LogEntryInput,
  type LogSession,
  type LogStatus,
} from "../shared/log.ts";

let queue: Promise<unknown> = Promise.resolve();

function serialized<T>(run: () => Promise<T>): Promise<T> {
  const next = queue.then(run, run);
  queue = next.catch(() => {});
  return next;
}

async function read(): Promise<LogSession> {
  const stored = await chrome.storage.session.get(LOG_KEY);
  const value = stored[LOG_KEY];
  return isLogSession(value) ? value : emptyLogSession();
}

async function write(session: LogSession): Promise<void> {
  await chrome.storage.session.set({ [LOG_KEY]: session });
}

async function setRecording(session: LogSession): Promise<void> {
  await write(session);
  await chrome.storage.local.set({ [RECORDING_KEY]: session.recording ? session.startedAt : 0 });
}

function statusOf(session: LogSession): LogStatus {
  return { recording: session.recording, count: session.entries.length };
}

function browserLabel(): string {
  const isFirefox = chrome.runtime.getURL("").startsWith("moz-extension:");
  return isFirefox ? "firefox" : "chrome";
}

export function logStatus(): Promise<LogStatus> {
  return serialized(async () => statusOf(await read()));
}

export function startLog(): Promise<LogStatus> {
  return serialized(async () => {
    const next: LogSession = {
      recording: true,
      startedAt: Date.now(),
      entries: [],
      dropped: 0,
    };
    await setRecording(next);
    return statusOf(next);
  });
}

export function stopLog(): Promise<{ status: LogStatus; text: string }> {
  return serialized(async () => {
    const current = await read();
    const next: LogSession = { ...current, recording: false };
    await setRecording(next);
    return { status: statusOf(next), text: renderLog(next, browserLabel()) };
  });
}

export function copyLog(): Promise<{ text: string }> {
  return serialized(async () => {
    const current = await read();
    return { text: renderLog(current, browserLabel()) };
  });
}

export function pushLog(entry: LogEntryInput): Promise<void> {
  return serialized(async () => {
    const current = await read();
    if (!current.recording) {
      return;
    }
    await write(appendEntry(current, entry));
  });
}
