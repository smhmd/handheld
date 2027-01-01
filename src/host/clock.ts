import { type PlayerState } from "../shared/messages.ts";

/** One press of left or right. */
export const STEP_SECONDS = 10;
/** How long holding left or right takes from one end of a video to the other. */
const CROSSING_SECONDS = 15;
const MIN_REPEAT_SECONDS = 2;
const MAX_REPEAT_SECONDS = 30;

/** How far to go for a repeat, `sinceMs` after the last, so that long and short videos feel alike. */
export function repeatedSeek(duration: PlayerState["duration"], sinceMs: number): number {
  if (typeof duration !== "number") {
    return STEP_SECONDS;
  }
  const by = (duration / CROSSING_SECONDS) * (sinceMs / 1000);
  return Math.min(MAX_REPEAT_SECONDS, Math.max(MIN_REPEAT_SECONDS, by));
}
