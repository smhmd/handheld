import { type Button } from "../pad/buttons.ts";
import { type ActionId } from "../shared/actions.ts";
import { type HoldTime } from "../shared/settings.ts";
import { type Layer } from "./layer.ts";

/** Long enough that a slow tap is never taken for one. */
export const HOLD_MS = 800;
/** Closing costs something, so it asks for more. */
export const CLOSE_HOLD_MS = 1300;
export const HOLD_SHOWS_MS = 200;
const HOLD_SCALE: Record<HoldTime, number> = { short: 0.65, normal: 1, long: 1.5 };

/**
 * Lifecycle of a single button press.
 *
 * - `waiting`: down, may still become a hold, a chord, or a tap on release.
 * - `showing-hold`: past `HOLD_SHOWS_MS`; the hold ring is filling on the prompt bar.
 * - `tapped`: acted immediately on press; still tracks layer ownership for release.
 * - `done`: completed as a hold or cancelled by a chord / layer change; release is a no-op.
 */
type PressState =
  | {
      phase: "waiting";
      layer: Layer | undefined;
      since: number;
      holdAction: ActionId | null;
      onlyHold: boolean;
    }
  | {
      phase: "showing-hold";
      layer: Layer | undefined;
      since: number;
      holdAction: ActionId;
      limit: number;
      onlyHold: boolean;
    }
  | { phase: "tapped"; layer: Layer | undefined; used: boolean }
  | { phase: "done" };

export interface PressCallbacks {
  top(): Layer | undefined;
  hasLayer(layer: Layer): boolean;
  holdOf(button: Button): ActionId | null;
  holdTime(): HoldTime;
  onTap(button: Button, layer: Layer | undefined): boolean;
  onHold(action: ActionId): void;
  onShowHold(button: Button, action: ActionId, durationMs: number): void;
  onEndHold(completed: boolean): void;
}

/** Tracks tap, hold, chord-cancellation, and layer ownership across concurrent button presses. */
export class PressTracker {
  private readonly presses = new Map<Button, PressState>();
  private readonly cb: PressCallbacks;

  constructor(cb: PressCallbacks) {
    this.cb = cb;
  }

  /** `onlyHold`: letting go early does nothing, for a press that woke the pad. */
  press(button: Button, now: number, onlyHold = false): void {
    const layer = this.cb.top();
    const holdAction = this.cb.holdOf(button);
    // View and Menu wait even without a hold, so the takeover chord does not trigger them.
    const waits = holdAction !== null || button === "view" || button === "menu";
    if (waits && (!layer || layer.holds)) {
      this.presses.set(button, { phase: "waiting", layer, since: now, holdAction, onlyHold });
    } else if (!onlyHold) {
      const used = this.cb.onTap(button, layer);
      this.presses.set(button, { phase: "tapped", layer, used });
    }
  }

  /** Whether a button is still on its way to a hold. */
  isPending(button: Button): boolean {
    const phase = this.presses.get(button)?.phase;
    return phase === "waiting" || phase === "showing-hold";
  }

  /** Advances pending holds and cancels any press whose layer changed or joined a chord. */
  tick(now: number): void {
    const pending = [...this.presses].filter(
      (entry): entry is [Button, Extract<PressState, { phase: "waiting" | "showing-hold" }>] =>
        entry[1].phase === "waiting" || entry[1].phase === "showing-hold",
    );
    const isChord = ["view", "menu"].every((name) => pending.some(([button]) => button === name));
    for (const [button, state] of pending) {
      if (isChord || this.cb.top() !== state.layer) {
        if (state.phase === "showing-hold") {
          this.cb.onEndHold(false);
        }
        this.presses.set(button, { phase: "done" });
        continue;
      }
      if (state.phase === "waiting") {
        if (!state.holdAction) {
          continue;
        }
        const limit =
          (state.holdAction === "close-tab" ? CLOSE_HOLD_MS : HOLD_MS) *
          HOLD_SCALE[this.cb.holdTime()];
        const held = now - state.since;
        if (held >= limit) {
          this.presses.set(button, { phase: "done" });
          this.cb.onEndHold(true);
          this.cb.onHold(state.holdAction);
        } else if (held >= HOLD_SHOWS_MS) {
          this.presses.set(button, {
            phase: "showing-hold",
            layer: state.layer,
            since: state.since,
            holdAction: state.holdAction,
            limit,
            onlyHold: state.onlyHold,
          });
          this.cb.onShowHold(button, state.holdAction, limit - HOLD_SHOWS_MS);
        }
      } else if (now - state.since >= state.limit) {
        this.presses.set(button, { phase: "done" });
        this.cb.onEndHold(true);
        this.cb.onHold(state.holdAction);
      }
    }
  }

  /** A release belongs to what was on top for the press, and to nothing that opened since. */
  release(button: Button): void {
    const state = this.presses.get(button);
    this.presses.delete(button);
    if (!state || state.phase === "done") {
      return;
    }
    if (state.phase === "showing-hold") {
      this.cb.onEndHold(false);
    }
    if (state.phase === "waiting" || state.phase === "showing-hold") {
      if (this.cb.top() === state.layer && !state.onlyHold) {
        const used = this.cb.onTap(button, state.layer);
        if (used && state.layer && this.cb.hasLayer(state.layer)) {
          state.layer.release?.(button);
        }
      }
      return;
    }
    if (state.used && state.layer && this.cb.hasLayer(state.layer)) {
      state.layer.release?.(button);
    }
  }

  clear(): void {
    for (const state of this.presses.values()) {
      if (state.phase === "showing-hold") {
        this.cb.onEndHold(false);
      }
    }
    this.presses.clear();
  }
}
