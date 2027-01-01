import { type Button } from "../pad/buttons.ts";
import { type ActionId } from "../shared/actions.ts";
import { type HoldTime } from "../shared/settings.ts";

/** Long enough that a slow tap is never taken for one. */
export const HOLD_MS = 800;
/** Closing costs something, so it asks for more. */
export const CLOSE_HOLD_MS = 1300;
export const HOLD_SHOWS_MS = 200;
const HOLD_SCALE: Record<HoldTime, number> = { short: 0.65, normal: 1, long: 1.5 };

/**
 * A button that is down.
 *
 * - `waiting`: may still become a hold, a chord, or a tap once it is let go.
 * - `showing`: long enough that the ring fills on the bar.
 * - `done`: has acted, or was cancelled. Letting go of it does nothing more.
 */
interface Press {
  phase: "waiting" | "showing" | "done";
  since: number;
  hold: ActionId | null;
  /** Letting go early does nothing. */
  onlyHold: boolean;
}

/** A hold on its way, for a page to draw. */
export interface Filling {
  button: Button;
  action: ActionId;
  /** Until it is done. */
  ms: number;
}

export interface PressCallbacks {
  holdOf(button: Button): ActionId | null;
  holdTime(): HoldTime;
  onTap(button: Button): void;
  onHold(button: Button, action: ActionId): void;
  onShowHold(filling: Filling): void;
  onEndHold(isDone: boolean): void;
}

/**
 * Tells taps from holds. What a button is held for is the same wherever the user is, so nothing here
 * depends on the page or on what is open.
 */
export class PressTracker {
  private readonly presses = new Map<Button, Press>();
  private readonly on: PressCallbacks;

  constructor(callbacks: PressCallbacks) {
    this.on = callbacks;
  }

  /** `onlyHold`: for a press that has done its job, such as waking the pad. */
  press(button: Button, now: number, onlyHold = false): void {
    const hold = this.on.holdOf(button);
    // View and Menu wait even without a hold, as together they are the switch.
    const waits = hold !== null || button === "view" || button === "menu";
    this.presses.set(button, { phase: waits ? "waiting" : "done", since: now, hold, onlyHold });
    if (!waits && !onlyHold) {
      this.on.onTap(button);
    }
  }

  tick(now: number): void {
    const pending = [...this.presses].filter(([, { phase }]) => phase !== "done");
    if (["view", "menu"].every((name) => pending.some(([button]) => button === name))) {
      for (const [button] of pending) {
        if (button === "view" || button === "menu") {
          this.cancel(button);
        }
      }
      return;
    }
    for (const [button, press] of pending) {
      const { hold, since, phase } = press;
      if (!hold) {
        continue;
      }
      const left = since + this.limitOf(hold) - now;
      if (left <= 0) {
        press.phase = "done";
        this.on.onEndHold(true);
        this.on.onHold(button, hold);
      } else if (phase === "waiting" && now - since >= HOLD_SHOWS_MS) {
        press.phase = "showing";
        this.on.onShowHold({ button, action: hold, ms: left });
      }
    }
  }

  release(button: Button): void {
    const press = this.presses.get(button);
    const isPending = press !== undefined && press.phase !== "done";
    this.cancel(button);
    this.presses.delete(button);
    if (isPending && !press.onlyHold) {
      this.on.onTap(button);
    }
  }

  /** What is on its way now, for a page that has only just come to the front. */
  filling(now: number): Filling | null {
    for (const [button, { phase, hold, since }] of this.presses) {
      if (phase === "showing" && hold) {
        return { button, action: hold, ms: since + this.limitOf(hold) - now };
      }
    }
    return null;
  }

  /** What is down has nothing more to do. */
  clear(): void {
    for (const button of this.presses.keys()) {
      this.cancel(button);
    }
  }

  private cancel(button: Button): void {
    const press = this.presses.get(button);
    if (press?.phase === "showing") {
      this.on.onEndHold(false);
    }
    if (press) {
      press.phase = "done";
    }
  }

  private limitOf(hold: ActionId): number {
    return (hold === "close-tab" ? CLOSE_HOLD_MS : HOLD_MS) * HOLD_SCALE[this.on.holdTime()];
  }
}
