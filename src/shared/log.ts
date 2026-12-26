declare global {
  /** True in dev/local builds, false in `vp run pack` release archives. */
  const DEV_LOGS: boolean;
}

export type LogWeight = 0 | 1 | 2;

export interface LogEntryInput {
  /** 0 = routine (move/scroll), 1 = action/layer/tab, 2 = failure/dead-end. */
  weight: LogWeight;
  page?: string;
  viewport?: string;
  text: string;
  details?: string[];
  /** Consecutive entries with the same foldKey on the same page collapse with a count. */
  foldKey?: string;
}

export interface LogEntry extends LogEntryInput {
  at: number;
  endAt?: number;
  count?: number;
}

export interface LogSession {
  recording: boolean;
  startedAt: number;
  entries: LogEntry[];
  dropped: number;
}

export interface LogStatus {
  recording: boolean;
  count: number;
}

export const LOG_KEY = "devLog";
const MAX_ENTRIES = 300;

export function emptyLogSession(): LogSession {
  return { recording: false, startedAt: 0, entries: [], dropped: 0 };
}

export function isLogSession(value: unknown): value is LogSession {
  return (
    typeof value === "object" &&
    value !== null &&
    "recording" in value &&
    typeof value.recording === "boolean" &&
    "entries" in value &&
    Array.isArray(value.entries)
  );
}

/** Appends one entry, folding consecutive matches and dropping lowest-weight lines when full. */
export function appendEntry(
  session: LogSession,
  input: LogEntryInput,
  now = Date.now(),
  limit = MAX_ENTRIES,
): LogSession {
  const at = Math.max(0, now - session.startedAt);
  const entries = [...session.entries];
  const last = entries.at(-1);
  if (
    input.foldKey &&
    last?.foldKey === input.foldKey &&
    last.page === input.page &&
    last.text === input.text
  ) {
    entries[entries.length - 1] = {
      ...last,
      endAt: at,
      count: (last.count ?? 1) + 1,
      details: input.details ?? last.details,
    };
    return { ...session, entries };
  }

  let { dropped } = session;
  while (entries.length >= limit) {
    let victim = -1;
    for (const weight of [0, 1, 2] as const) {
      victim = entries.findIndex((entry) => entry.weight === weight);
      if (victim !== -1) {
        break;
      }
    }
    if (victim === -1) {
      break;
    }
    entries.splice(victim, 1);
    dropped += 1;
  }

  entries.push({ ...input, at });
  return { ...session, entries, dropped };
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1).padStart(4, "0")}s`;
}

/** Renders the session into a compact, readable log suitable for pasting into chat. */
export function renderLog(session: LogSession, browser = ""): string {
  const stamp = session.startedAt
    ? new Date(session.startedAt).toISOString().slice(0, 16).replace("T", " ")
    : "empty";
  const header = ["# Handheld log", stamp, browser].filter(Boolean).join(" · ");
  const lines = [header];
  if (session.dropped > 0) {
    lines.push(`(dropped ${session.dropped} routine lines)`);
  }
  let currentPage: string | undefined;
  for (const entry of session.entries) {
    if (entry.page && entry.page !== currentPage) {
      currentPage = entry.page;
      const view = entry.viewport ? ` (${entry.viewport})` : "";
      lines.push(`--- ${entry.page}${view} ---`);
    }
    const time =
      entry.endAt !== undefined && entry.endAt > entry.at
        ? `${seconds(entry.at)}–${seconds(entry.endAt)}`
        : seconds(entry.at);
    const repeat = entry.count && entry.count > 1 ? ` ×${entry.count}` : "";
    lines.push(`${time} ${entry.text}${repeat}`);
    for (const detail of entry.details ?? []) {
      lines.push(`  ${detail}`);
    }
  }
  return lines.join("\n");
}
