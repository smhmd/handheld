import { type Button } from "../pad/buttons.ts";
import { detectFamily } from "../pad/glyphs.ts";
import { PadReader, type PadFrame, type PadState } from "../pad/reader.ts";
import { type ActionId, isBindable, isBumper, isTabSwitch } from "../shared/actions.ts";
import {
  type Acted,
  type Analog,
  type Front,
  type FromPage,
  type TabAction,
  type ToPage,
} from "../shared/messages.ts";
import { DEFAULT_SETTINGS, type Settings } from "../shared/settings.ts";
import { type Cue } from "./feedback.ts";
import { PressTracker } from "./presses.ts";

/** What the browser does, wherever the user is. Pages are not asked. */
const BROWSER: Partial<Record<ActionId, TabAction>> = {
  "previous-tab": { type: "previous" },
  "next-tab": { type: "next" },
  "close-tab": { type: "close" },
  "reopen-tab": { type: "reopen" },
  "new-tab": { type: "new" },
};

/** What is left on the browser's own pages, which cannot be moved around in. */
const WITHOUT_PAGE: Partial<Record<ActionId, TabAction>> = {
  ...BROWSER,
  back: { type: "go-back" },
  activate: { type: "new" },
  "site-search": { type: "new" },
  launcher: { type: "new" },
  menu: { type: "new" },
};

/** These only show where focus is when the pad is picked up. The rest are plain to see. */
const WAKING: ReadonlySet<Button> = new Set(["a", "b", "x", "y", "view"]);

const AT_REST: Analog = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 }, lt: 0, rt: 0 };

/** The open line to a page. */
export interface Line {
  send(message: ToPage): void;
}

interface Page {
  line: Line;
  /** The page has the controller for itself. */
  yields: boolean;
  /** What it was last told, if nobody has asked yet. */
  memory: { isAwake: boolean; hasCursor: boolean } | null;
}

export interface Browser {
  /** Does it to whatever is in front by then. Answers what is in front after that. */
  act(action: TabAction): Promise<Acted>;
  /** Looks once more what is in front. Not every system says when another program comes in front. */
  confirm(): void;
  /** Another controller is in use. */
  used(padId: string): void;
  cue(cue: Cue, settings: Settings, padIndex: number): void;
}

/** What there is to read: a controller somebody uses, one that lies there, or none. */
export type Pace = "in-use" | "resting" | "absent";

/** Between two presses, people look at where they got to. */
const REST_MS = 5000;

const round = (value: number): number => Math.round(value * 100) / 100;

/**
 * Everything there is to know about the controller, for as long as the browser runs: what is pressed
 * and held, whether the pad is in use, and whether the cursor is on. There is one, and pages come and
 * go in front of it, so nothing has to be handed from one to the next. A page is told what was
 * pressed, and decides what that means where the user is. What belongs to the browser it never hears.
 */
export class Session {
  private readonly browser: Browser;
  private readonly reader = new PadReader();
  private readonly pages = new Map<number, Page>();
  private settings: Settings = DEFAULT_SETTINGS;
  private front: Front | null = null;
  private isAwake = false;
  private hasCursor = false;
  private padId = "";
  private padIndex = 0;
  private isActive = false;
  private analog = JSON.stringify(AT_REST);
  /** Something is being done that may put another page in front. */
  private changing = 0;
  private queue: Promise<void> = Promise.resolve();
  private down: readonly Button[] = [];
  /** When the controller was last read, and last in use. */
  private now = 0;
  private usedAt = -Infinity;

  private readonly presses = new PressTracker({
    holdOf: (button) => {
      const action = isBindable(button) ? this.settings.holds[button] : "none";
      return action === "none" ? null : action;
    },
    holdTime: () => this.settings.holdTime,
    onTap: (button) => this.tap(button),
    onHold: (button, action) => this.hold(button, action),
    onShowHold: (filling) => this.tell({ type: "hold", filling }),
    onEndHold: (isDone) => this.tell({ type: "hold-end", isDone }),
  });

  constructor(browser: Browser) {
    this.browser = browser;
  }

  /** Whether anybody is there to press anything. Otherwise the controller is not even read. */
  get isListening(): boolean {
    return this.front !== null;
  }

  isInFront(tabId: number): boolean {
    return this.front?.tabId === tabId;
  }

  setSettings(settings: Settings): void {
    this.settings = settings;
  }

  setFront(front: Front | null): void {
    const { front: before } = this;
    this.front = front;
    if (front?.tabId === before?.tabId) {
      return;
    }
    this.presses.clear();
    if (before) {
      this.pages.get(before.tabId)?.line.send({ type: "away" });
    } else {
      // Whatever is down was pressed while another window had the controller.
      this.reader.restart();
    }
    this.introduce();
  }

  // Pages

  connect(tabId: number, line: Line): void {
    this.pages.set(tabId, { line, yields: true, memory: null });
  }

  disconnect(tabId: number, line: Line): void {
    if (this.pages.get(tabId)?.line === line) {
      this.pages.delete(tabId);
    }
  }

  hear(tabId: number, line: Line, message: FromPage): void {
    const page = this.pages.get(tabId);
    if (page?.line !== line) {
      return;
    }
    const isFront = this.isInFront(tabId);
    switch (message.type) {
      case "hello":
        page.yields = message.yields;
        page.memory = message;
        if (isFront) {
          this.introduce();
        }
        break;
      case "yields":
        page.yields = message.yields;
        if (isFront) {
          this.presses.clear();
          this.introduce();
        }
        break;
      case "asleep":
        if (isFront) {
          this.isAwake = false;
          this.hasCursor = false;
          this.presses.clear();
        }
        break;
      case "cursor":
        if (isFront) {
          this.hasCursor = message.isOn;
        }
        break;
      case "cue":
        this.browser.cue(message.cue, this.settings, this.padIndex);
        break;
      default:
        // For whoever brought the line: where a page reads the controller, and where focus went.
        break;
    }
  }

  private page(): Page | undefined {
    return this.front && this.changing === 0 ? this.pages.get(this.front.tabId) : undefined;
  }

  private tell(message: ToPage): void {
    const page = this.page();
    if (page && !page.yields) {
      page.line.send(message);
    }
  }

  /** Tells the page in front how things are. */
  private introduce(): void {
    const memory = this.page()?.memory;
    if (memory) {
      // Only news if this has just been started again, and then the page in front knows best.
      this.isAwake ||= memory.isAwake;
      this.hasCursor ||= memory.hasCursor;
      for (const page of this.pages.values()) {
        page.memory = null;
      }
    }
    this.analog = JSON.stringify(AT_REST);
    this.tell({
      type: "state",
      isAwake: this.isAwake,
      hasCursor: this.hasCursor,
      padId: this.padId,
      filling: this.presses.filling(this.now),
    });
  }

  // The controller

  /** Takes in how the controller is at a moment. Answers how soon it is worth looking again. */
  read(pads: readonly (PadState | null)[], now: number): Pace {
    this.now = now;
    const frame = this.reader.read(pads, now, {
      deadzone: this.settings.deadzone,
      isSwapped: (id) => this.isSwapped(id),
    });
    this.down = frame?.down ?? [];
    if (frame?.active && !this.isActive) {
      this.browser.confirm();
    }
    this.isActive = frame?.active === true;
    if (frame) {
      this.padIndex = frame.index;
      if (frame.active && frame.id !== this.padId) {
        this.padId = frame.id;
        this.browser.used(frame.id);
        this.introduce();
      }
      this.handle(frame, now);
    } else {
      this.presses.clear();
      return "absent";
    }
    if (frame.active) {
      this.usedAt = now;
    }
    return now - this.usedAt < REST_MS ? "in-use" : "resting";
  }

  private isSwapped(id: string): boolean {
    const { swapConfirm } = this.settings;
    return swapConfirm === "auto" ? detectFamily(id) === "nintendo" : swapConfirm === "on";
  }

  private handle(frame: PadFrame, now: number): void {
    const page = this.page();
    if (page?.yields) {
      if (frame.chord) {
        // Who asks for Handheld is holding the pad.
        this.isAwake = true;
        page.line.send({ type: "switch", padId: frame.id });
      } else if (frame.pressed.length > 0) {
        page.line.send({ type: "unheard", padId: frame.id });
      }
      return;
    }
    if (frame.chord) {
      this.tell({ type: "switch", padId: frame.id });
      return;
    }
    if (frame.active && !this.isAwake) {
      this.isAwake = true;
      this.introduce();
      if (this.front?.isRestricted) {
        // Nothing can be shown there, so nobody would know that a press was spent on it.
      } else if (frame.isNew || frame.step || frame.pressed.some((button) => WAKING.has(button))) {
        // The first press only shows where focus is. A hold shows what is coming, so it may go on.
        for (const button of frame.pressed) {
          this.presses.press(button, now, true);
        }
        return;
      }
    }
    for (const button of frame.pressed) {
      this.tell({ type: "down", button });
      this.presses.press(button, now);
    }
    for (const button of frame.released) {
      this.presses.release(button);
      this.tell({ type: "up", button });
    }
    this.presses.tick(now);
    if (frame.step) {
      this.tell({ type: "step", step: frame.step });
    }
    this.sendAnalog(frame);
  }

  private sendAnalog({ left, right, lt, rt }: PadFrame): void {
    const analog: Analog = {
      left: { x: round(left.x), y: round(left.y) },
      right: { x: round(right.x), y: round(right.y) },
      lt: round(lt),
      rt: round(rt),
    };
    const next = JSON.stringify(analog);
    if (next !== this.analog) {
      this.analog = next;
      this.tell({ type: "analog", analog });
    }
  }

  // Taps and holds

  private tap(button: Button): void {
    if (!isBindable(button)) {
      this.tell({ type: "tap", button });
      return;
    }
    const action = this.settings.taps[button];
    if (isBumper(button) && isTabSwitch(action)) {
      this.browse(BROWSER[action]);
    } else if (this.front?.isRestricted) {
      this.browse(WITHOUT_PAGE[action]);
    } else if (this.front && !this.pages.has(this.front.tabId)) {
      // Nothing has loaded yet, or ever will.
      this.browse(action === "back" ? WITHOUT_PAGE.back : undefined);
    } else {
      this.tell({ type: "tap", button });
    }
  }

  private hold(button: Button, action: ActionId): void {
    const own = this.front?.isRestricted ? WITHOUT_PAGE[action] : BROWSER[action];
    if (!own) {
      this.tell({ type: "do", action });
      return;
    }
    this.browser.cue("select", this.settings, this.padIndex);
    this.browse(own, () => {
      // Still held, it goes on to close the next one, after the same wait and with the same ring.
      if (own.type === "close" && this.down.includes(button)) {
        this.presses.press(button, this.now, true);
      }
    });
  }

  /** One at a time and in order, each to what the one before has left in front. */
  private browse(action: TabAction | undefined, then?: () => void): void {
    if (!action) {
      return;
    }
    this.changing += 1;
    this.queue = this.queue.then(async () => {
      const result = await this.browser.act(action).catch(() => null);
      this.changing -= 1;
      if (result) {
        this.setFront(result.front);
      }
      if (this.changing === 0) {
        this.introduce();
      }
      if (result?.isDone) {
        then?.();
      }
    });
  }
}
