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
  step: {
    dir: Direction;
    repeat: boolean;
    stick: boolean;
    /** The other direction, when the stick is held between two. The D-pad never is. */
    aside?: Direction;
  } | null;
  left: Stick;
  right: Stick;
  lt: number;
  rt: number;
  /** View and Menu have been held together long enough. Reported once per hold. */
  chord: boolean;
  /** All that is down, with what has been since before this page showed and counts for nothing. */
  down: Button[];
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
/**
 * The eight directions of the stick. Up, down, left and right reach this many degrees to either side,
 * so each is 50 wide, and the four between them have the other 40.
 */
export const STRAIGHT_DEGREES = 25;
/** A held stick goes this much further before it counts as the next direction over. */
const HOLD_DEGREES = 5;
/** Held between two, it is up or down first, unless sideways is this many times longer. */
const SIDEWAYS_FIRST = 1.35;
/**
 * A thumb is still on its way when a push begins to count, and often not yet where it is going. The
 * push is read once it is nearly out, goes no further, or has taken this long.
 */
const STICK_OUT = 0.9;
const STICK_SETTLE_MS = 50;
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

/** Inputs already held right after a page/tab appears are drained until released. */
type CarryOverState =
  | { phase: "fresh"; until: number }
  | { phase: "draining"; buttons: Set<Button>; stick: boolean }
  | { phase: "ready" };

/** View + Menu takeover chord lifecycle. */
type ChordState = { phase: "idle" } | { phase: "arming"; since: number } | { phase: "fired" };

/** One of eight directions: `aside` is there when it is between two. */
export interface Heading {
  dir: Direction;
  aside?: Direction;
}

/** The left stick, from resting to held out. A push is only read once it is clear where it goes. */
type StickState =
  | { phase: "idle" }
  | { phase: "pushing"; since: number; furthest: Stick }
  | { phase: "held"; heading: Heading };

/** Directional step repeat lifecycle. */
type RepeatState =
  | { phase: "idle" }
  | { phase: "held"; heading: Heading; nextAt: number; count: number };

/** Which of the eight directions a stick points in, staying with the one it has if that is close. */
export function headingOf({ x, y }: Stick, current?: Heading): Heading {
  const sideways: Direction = x < 0 ? "left" : "right";
  const vertical: Direction = y < 0 ? "up" : "down";
  /** Degrees from straight up or down. */
  const angle = (Math.atan2(Math.abs(x), Math.abs(y)) * 180) / Math.PI;
  const isBetween = current?.aside !== undefined;
  const reach = STRAIGHT_DEGREES + (current ? (isBetween ? -HOLD_DEGREES : HOLD_DEGREES) : 0);
  if (angle <= reach) {
    return { dir: vertical };
  }
  if (angle >= 90 - reach) {
    return { dir: sideways };
  }
  return Math.abs(x) > Math.abs(y) * SIDEWAYS_FIRST
    ? { dir: sideways, aside: vertical }
    : { dir: vertical, aside: sideways };
}

/** Whether two are at most one over from each other, as when a held thumb wanders. */
function isClose(a: Heading, b: Heading): boolean {
  return [b.dir, b.aside].some((dir) => dir !== undefined && (dir === a.dir || dir === a.aside));
}

export class PadReader {
  private index: number | null = null;
  private readonly down = new Set<Button>();
  private stick: StickState = { phase: "idle" };
  private carryOver: CarryOverState;
  private chord: ChordState = { phase: "idle" };
  private repeat: RepeatState = { phase: "idle" };

  /** `until`: as in `restart`. */
  constructor(until = Infinity) {
    this.carryOver = { phase: "fresh", until };
  }

  /**
   * Call when the page becomes visible or gains focus: held buttons belong to what came before,
   * however late a slow page gets around to reading them. `until` is for when that is not certain.
   */
  restart(until = Infinity): void {
    this.index = null;
    this.down.clear();
    this.stick = { phase: "idle" };
    this.carryOver = { phase: "fresh", until };
    this.chord = { phase: "idle" };
    this.repeat = { phase: "idle" };
  }

  read(pads: readonly (PadState | null)[], now: number, options: ReaderOptions): PadFrame | null {
    const pad = this.choose(pads);
    if (!pad) {
      // Browsers show a pad once something is pressed. Soon after, that is a button held since
      // before this page showed. Later, it is meant for this page.
      this.restart(now + CARRY_OVER_MS);
      return null;
    }

    const held = this.heldButtons(pad, options.swapConfirm);
    const left = applyDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, options.deadzone);
    const right = applyDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, options.deadzone);

    const { usableLeft, ltIgnored, rtIgnored } = this.filterCarryOver(held, left, now);

    let pressed = [...held].filter((button) => !this.down.has(button));
    let released = [...this.down].filter((button) => !held.has(button));
    this.down.clear();
    for (const button of held) {
      this.down.add(button);
    }

    const chord = this.advanceChord(held, now);
    if (this.chord.phase === "fired") {
      // Until both are up again, they belong to the chord and are not buttons of their own.
      const isOther = (button: Button): boolean => button !== "view" && button !== "menu";
      pressed = pressed.filter(isOther);
      released = released.filter(isOther);
      if (!held.has("view") && !held.has("menu")) {
        this.chord = { phase: "idle" };
      }
    }

    const lt = ltIgnored ? 0 : (pad.buttons[6]?.value ?? 0);
    const rt = rtIgnored ? 0 : (pad.buttons[7]?.value ?? 0);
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
      down: [...held, ...(this.carryOver.phase === "draining" ? this.carryOver.buttons : [])],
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

  private filterCarryOver(
    held: Set<Button>,
    left: Stick,
    now: number,
  ): { usableLeft: Stick; ltIgnored: boolean; rtIgnored: boolean } {
    if (this.carryOver.phase === "fresh") {
      const stickHeld = left.x !== 0 || left.y !== 0;
      if (now < this.carryOver.until && (held.size > 0 || stickHeld)) {
        this.carryOver = { phase: "draining", buttons: new Set(held), stick: stickHeld };
      } else {
        this.carryOver = { phase: "ready" };
      }
    }
    if (this.carryOver.phase !== "draining") {
      return { usableLeft: left, ltIgnored: false, rtIgnored: false };
    }
    const { buttons } = this.carryOver;
    for (const button of buttons) {
      if (!held.delete(button)) {
        buttons.delete(button);
      }
    }
    if (this.carryOver.stick && left.x === 0 && left.y === 0) {
      this.carryOver.stick = false;
    }
    const ltIgnored = buttons.has("lt");
    const rtIgnored = buttons.has("rt");
    const usableLeft = this.carryOver.stick ? { x: 0, y: 0 } : left;
    if (buttons.size === 0 && !this.carryOver.stick) {
      this.carryOver = { phase: "ready" };
    }
    return { usableLeft, ltIgnored, rtIgnored };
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

  private advanceChord(held: Set<Button>, now: number): boolean {
    if (this.chord.phase === "fired") {
      return false;
    }
    if (!held.has("view") || !held.has("menu")) {
      this.chord = { phase: "idle" };
      return false;
    }
    if (this.chord.phase === "idle") {
      this.chord = { phase: "arming", since: now };
      return false;
    }
    if (now - this.chord.since < CHORD_MS) {
      return false;
    }
    this.chord = { phase: "fired" };
    return true;
  }

  private readStep(held: Set<Button>, left: Stick, now: number): PadFrame["step"] {
    const pressed = [...held].find(isDirection);
    const pushed = this.readStick(left, now);
    const heading = pressed ? { dir: pressed } : pushed;
    const stick = pressed === undefined;
    if (!heading) {
      this.repeat = { phase: "idle" };
      return null;
    }
    if (this.repeat.phase === "idle" || !isClose(this.repeat.heading, heading)) {
      this.repeat = { phase: "held", heading, nextAt: now + REPEAT_DELAY_MS, count: 0 };
      return { ...heading, repeat: false, stick };
    }
    if (now < this.repeat.nextAt) {
      return null;
    }
    const count = this.repeat.count + 1;
    const delay = count < REPEATS_UNTIL_FAST ? REPEAT_SLOW_MS : REPEAT_FAST_MS;
    this.repeat = { phase: "held", heading, nextAt: now + delay, count };
    return { ...heading, repeat: true, stick };
  }

  /** Where the stick is held, once that is clear. */
  private readStick(left: Stick, now: number): Heading | null {
    const length = Math.hypot(left.x, left.y);
    if (this.stick.phase === "idle") {
      if (length < STICK_ENGAGE) {
        return null;
      }
      this.stick = { phase: "pushing", since: now, furthest: left };
      if (length < STICK_OUT) {
        return null;
      }
    }
    if (this.stick.phase === "pushing") {
      const { since, furthest } = this.stick;
      const isGoing = length > Math.hypot(furthest.x, furthest.y);
      if (isGoing && length < STICK_OUT && now - since < STICK_SETTLE_MS) {
        this.stick = { phase: "pushing", since, furthest: left };
        return null;
      }
      // A flick may already be on its way back. Where it got to is what was meant.
      this.stick = { phase: "held", heading: headingOf(isGoing ? left : furthest) };
      return this.stick.heading;
    }
    if (length < STICK_RELEASE) {
      this.stick = { phase: "idle" };
      return null;
    }
    this.stick = { phase: "held", heading: headingOf(left, this.stick.heading) };
    return this.stick.heading;
  }
}
