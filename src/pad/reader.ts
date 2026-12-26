import { BUTTONS, isDirection, type Button, type Direction } from "./buttons.ts";

export interface Stick {
  x: number;
  y: number;
}

/** The parts of a Gamepad that are read here. */
export type PadState = Pick<Gamepad, "id" | "index" | "connected" | "axes" | "buttons">;

export interface PadFrame {
  id: string;
  index: number;
  pressed: Button[];
  released: Button[];
  /** A step in one direction, from the D-pad or left stick. Repeats while held. */
  step: { dir: Direction; repeat: boolean; stick: boolean } | null;
  left: Stick;
  right: Stick;
  lt: number;
  rt: number;
  /** View and Menu have been held together long enough. Reported once per hold. */
  chord: boolean;
  /** The user is doing something with the pad right now. */
  active: boolean;
}

export interface ReaderOptions {
  deadzone: number;
  /** Swap A/B and X/Y, for pads whose confirm button is on the right. */
  swapConfirm: boolean;
}

/**
 * Buttons already down this soon after a page appears were pressed on the previous page or tab.
 * They stay ignored until released, so one press never acts twice.
 */
export const CARRY_OVER_MS = 250;
const REPEAT_DELAY_MS = 360;
const REPEAT_SLOW_MS = 130;
const REPEAT_FAST_MS = 75;
const REPEATS_UNTIL_FAST = 6;
const CHORD_MS = 700;
const STICK_ENGAGE = 0.55;
const STICK_RELEASE = 0.35;
/** The other axis has to win clearly before a held stick changes direction. */
const AXIS_STICKINESS = 1.35;
const PRESS_THRESHOLD = 0.5;
const TRIGGER_REST = 0.08;

const SWAPPED: Partial<Record<Button, Button>> = { a: "b", b: "a", x: "y", y: "x" };

/** Radial deadzone, rescaled so movement starts from zero at its edge. */
export function applyDeadzone(x: number, y: number, deadzone: number): Stick {
  const length = Math.hypot(x, y);
  if (length <= deadzone) {
    return { x: 0, y: 0 };
  }
  const scale = Math.min(1, (length - deadzone) / (1 - deadzone)) / length;
  return { x: x * scale, y: y * scale };
}

export class PadReader {
  private index: number | null = null;
  private readonly down = new Set<Button>();
  private readonly ignored = new Set<Button>();
  private stickIgnored = false;
  private stickDir: Direction | null = null;
  private stepDir: Direction | null = null;
  private nextRepeat = 0;
  private repeats = 0;
  private chordSince: number | null = null;
  private chordDone = false;
  private settled = false;
  private startedAt: number;

  constructor(now: number) {
    this.startedAt = now;
  }

  /** Call when the page becomes visible or gains focus: held buttons belong to what came before. */
  restart(now: number): void {
    this.startedAt = now;
    this.settled = false;
    this.index = null;
    this.down.clear();
    this.ignored.clear();
    this.stickIgnored = false;
    this.stickDir = null;
    this.stepDir = null;
    this.chordSince = null;
    this.chordDone = false;
  }

  read(pads: readonly (PadState | null)[], now: number, options: ReaderOptions): PadFrame | null {
    const pad = this.choose(pads);
    if (!pad) {
      this.restart(now);
      return null;
    }

    const held = this.heldButtons(pad, options.swapConfirm);
    const left = applyDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, options.deadzone);
    const right = applyDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, options.deadzone);

    if (!this.settled) {
      this.settled = true;
      if (now - this.startedAt < CARRY_OVER_MS) {
        for (const button of held) {
          this.ignored.add(button);
        }
        this.stickIgnored = left.x !== 0 || left.y !== 0;
      }
    }
    for (const button of this.ignored) {
      if (!held.delete(button)) {
        this.ignored.delete(button);
      }
    }
    if (this.stickIgnored && left.x === 0 && left.y === 0) {
      this.stickIgnored = false;
    }

    let pressed = [...held].filter((button) => !this.down.has(button));
    let released = [...this.down].filter((button) => !held.has(button));
    this.down.clear();
    for (const button of held) {
      this.down.add(button);
    }

    const chord = this.readChord(held, now);
    if (this.chordDone) {
      // Until both are up again, they belong to the chord and are not buttons of their own.
      const isOther = (button: Button): boolean => button !== "view" && button !== "menu";
      pressed = pressed.filter(isOther);
      released = released.filter(isOther);
      if (!held.has("view") && !held.has("menu")) {
        this.chordDone = false;
      }
    }

    const lt = this.ignored.has("lt") ? 0 : (pad.buttons[6]?.value ?? 0);
    const rt = this.ignored.has("rt") ? 0 : (pad.buttons[7]?.value ?? 0);
    const usableLeft = this.stickIgnored ? { x: 0, y: 0 } : left;
    const step = this.readStep(held, usableLeft, now);

    return {
      id: pad.id,
      index: pad.index,
      pressed: pressed.filter((button) => !isDirection(button)),
      released: released.filter((button) => !isDirection(button)),
      step,
      left: usableLeft,
      right,
      lt: lt > TRIGGER_REST ? lt : 0,
      rt: rt > TRIGGER_REST ? rt : 0,
      chord,
      active:
        held.size > 0 ||
        released.length > 0 ||
        usableLeft.x !== 0 ||
        usableLeft.y !== 0 ||
        right.x !== 0 ||
        right.y !== 0 ||
        lt > TRIGGER_REST ||
        rt > TRIGGER_REST,
    };
  }

  /** Stays with the pad in use until another one has a button pressed. */
  private choose(pads: readonly (PadState | null)[]): PadState | null {
    const connected = pads.filter((pad): pad is PadState => pad?.connected === true);
    const current = connected.find((pad) => pad.index === this.index);
    const currentBusy = current?.buttons.some((button) => button.pressed) ?? false;
    const other = currentBusy
      ? undefined
      : connected.find((pad) => pad !== current && pad.buttons.some((button) => button.pressed));
    const chosen = other ?? current ?? connected[0] ?? null;
    if (chosen && this.index !== null && chosen.index !== this.index) {
      this.down.clear();
    }
    this.index = chosen?.index ?? null;
    return chosen;
  }

  private heldButtons(pad: PadState, swapConfirm: boolean): Set<Button> {
    const held = new Set<Button>();
    for (const [index, name] of BUTTONS.entries()) {
      const button = pad.buttons[index];
      if (button && (button.pressed || button.value > PRESS_THRESHOLD)) {
        held.add((swapConfirm ? SWAPPED[name] : undefined) ?? name);
      }
    }
    return held;
  }

  private readChord(held: Set<Button>, now: number): boolean {
    if (!held.has("view") || !held.has("menu")) {
      this.chordSince = null;
      return false;
    }
    this.chordSince ??= now;
    if (this.chordDone || now - this.chordSince < CHORD_MS) {
      return false;
    }
    this.chordDone = true;
    return true;
  }

  private readStep(held: Set<Button>, left: Stick, now: number): PadFrame["step"] {
    const pressed = [...held].find(isDirection);
    const dir = pressed ?? this.readStickDirection(left);
    const stick = pressed === undefined;
    if (!dir) {
      this.stepDir = null;
      return null;
    }
    if (dir !== this.stepDir) {
      this.stepDir = dir;
      this.repeats = 0;
      this.nextRepeat = now + REPEAT_DELAY_MS;
      return { dir, repeat: false, stick };
    }
    if (now < this.nextRepeat) {
      return null;
    }
    this.repeats += 1;
    this.nextRepeat = now + (this.repeats < REPEATS_UNTIL_FAST ? REPEAT_SLOW_MS : REPEAT_FAST_MS);
    return { dir, repeat: true, stick };
  }

  private readStickDirection({ x, y }: Stick): Direction | null {
    const wasHorizontal = this.stickDir === "left" || this.stickDir === "right";
    const wasVertical = this.stickDir === "up" || this.stickDir === "down";
    const horizontal =
      Math.abs(x) * (wasHorizontal ? AXIS_STICKINESS : 1) >
      Math.abs(y) * (wasVertical ? AXIS_STICKINESS : 1);
    const strength = Math.abs(horizontal ? x : y);
    if (strength < (this.stickDir ? STICK_RELEASE : STICK_ENGAGE)) {
      this.stickDir = null;
    } else if (horizontal) {
      this.stickDir = x < 0 ? "left" : "right";
    } else {
      this.stickDir = y < 0 ? "up" : "down";
    }
    return this.stickDir;
  }
}
