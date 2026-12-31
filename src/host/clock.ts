import { type PlayerState } from "../shared/messages.ts";

/** One press of left or right. */
export const STEP_SECONDS = 10;
/** How long holding left or right takes from one end of a video to the other. */
const CROSSING_SECONDS = 15;
const MIN_REPEAT_SECONDS = 2;
const MAX_REPEAT_SECONDS = 30;

function clock(seconds: number, withHours: boolean): string {
  const whole = Math.max(0, Math.floor(seconds));
  const pad = (value: number): string => String(value).padStart(2, "0");
  const minutes = Math.floor(whole / 60);
  return withHours
    ? `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(whole % 60)}`
    : `${minutes}:${pad(whole % 60)}`;
}

/** "2:31 / 10:05", `ageMs` after the state was read. The page only reports changes. */
export function playTime({ time, duration, running, speed }: PlayerState, ageMs: number): string {
  if (duration === "live") {
    return "Live";
  }
  const now = time + (running ? (ageMs / 1000) * speed : 0);
  const withHours = (duration ?? now) >= 3600;
  return duration === null
    ? clock(now, withHours)
    : `${clock(Math.min(now, duration), withHours)} / ${clock(duration, withHours)}`;
}

/** How far to go for a repeat, `sinceMs` after the last, so that long and short videos feel alike. */
export function repeatedSeek(duration: PlayerState["duration"], sinceMs: number): number {
  if (typeof duration !== "number") {
    return STEP_SECONDS;
  }
  const by = (duration / CROSSING_SECONDS) * (sinceMs / 1000);
  return Math.min(MAX_REPEAT_SECONDS, Math.max(MIN_REPEAT_SECONDS, by));
}
