import { type Button, type Direction } from "../pad/buttons.ts";
import { type PadFrame } from "../pad/reader.ts";
import { type AgentCommand } from "../shared/messages.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { type Prompt } from "./ui.ts";

const SPEED = 1100;
/** Light tilts stay slow enough for small targets. */
const CURVE = 1.7;
/** Over something clickable the cursor slows down, which makes small targets easy to stop on. */
const FRICTION = 0.5;
const EDGE = 26;
const EDGE_SCROLL = 900;
const HOVER_EVERY_MS = 40;
const GLIDE = 0.35;

interface Point {
  x: number;
  y: number;
}

/**
 * How the cursor is currently driven:
 * - `attached`: parked on the D-pad-focused element (`A` activates focus directly).
 * - `gliding`: smoothly moving to the newly D-pad-focused element (`A` still activates focus).
 * - `free`: driven by the left stick (`A` sends synthetic pointer down/up).
 */
type TrackState =
  | { mode: "attached" }
  | { mode: "gliding"; goal: Point }
  | { mode: "free"; moving: boolean; down: boolean; over: boolean; pull: Point | null };

/**
 * A free cursor that shares the page with focus. The stick moves the cursor; the D-pad moves focus,
 * and takes the cursor along to whatever it lands on.
 */
export class CursorLayer implements Layer {
  readonly name = "cursor";
  readonly scrolls = true;
  readonly holds = true;
  private readonly host: HostApi;
  private x: number;
  private y: number;
  private track: TrackState;
  private lastHover = 0;
  private scrolling = false;
  private covered = false;

  constructor(host: HostApi) {
    this.host = host;
    const { focusPoint } = host;
    this.track = focusPoint
      ? { mode: "attached" }
      : { mode: "free", moving: false, down: false, over: false, pull: null };
    this.x = focusPoint?.x ?? innerWidth / 2;
    this.y = focusPoint?.y ?? innerHeight / 2;
    this.draw();
  }

  prompts(): Prompt[] {
    return [
      { glyphs: ["a"], label: "Click" },
      { glyphs: ["r3"], label: "Done" },
    ];
  }

  press(button: Button): boolean {
    switch (button) {
      case "a":
        this.host.cue("select");
        if (this.track.mode !== "free") {
          void this.host.act({ type: "activate" });
          break;
        }
        this.track.down = true;
        this.point("down");
        break;
      case "x":
        this.point("context");
        break;
      case "b":
      case "r3":
        this.leave();
        break;
      default:
        return false;
    }
    this.draw();
    return true;
  }

  release(button: Button): void {
    if (button === "a" && this.track.mode === "free" && this.track.down) {
      this.track.down = false;
      void this.host.act(this.command("up"));
      this.draw();
    }
  }

  step(dir: Direction, stick: boolean): void {
    if (!stick) {
      void this.moveFocus(dir);
    }
  }

  tick(frame: PadFrame, seconds: number): void {
    const { x, y } = frame.left;
    const moving = x !== 0 || y !== 0;
    if (moving) {
      const free = this.toFree();
      free.moving = true;
      const length = Math.hypot(x, y);
      const friction = free.over && !free.down ? FRICTION : 1;
      const speed = SPEED * length ** (CURVE - 1) * this.host.settings.cursorSpeed * friction;
      this.x = Math.min(innerWidth - 1, Math.max(0, this.x + x * speed * seconds));
      this.y = Math.min(innerHeight - 1, Math.max(0, this.y + y * speed * seconds));
      this.draw();
      this.hover();
    } else if (this.track.mode === "free") {
      const wasMoving = this.track.moving;
      this.track.moving = false;
      if (wasMoving && this.track.pull && !this.track.down) {
        // Let go near a target: settle on it.
        this.x += this.track.pull.x;
        this.y += this.track.pull.y;
        this.track.pull = null;
        this.draw();
        this.point("move");
      }
    } else if (this.track.mode === "gliding") {
      this.glide(this.track.goal, seconds);
    }
    if (frame.right.y !== 0 || frame.lt > 0 || frame.rt > 0) {
      // What was under the cursor is scrolling away.
      this.toFree();
    }
    this.pushEdges(x, y);
  }

  onTop(isOnTop: boolean): void {
    this.covered = !isOnTop;
    this.draw();
  }

  closed(): void {
    this.covered = true;
    if (this.track.mode === "free" && this.track.down) {
      this.track.down = false;
      this.point("up");
    }
    this.host.ui.hideCursor();
  }

  /** The stick or a scroll has parted the cursor from focus. */
  private toFree(): Extract<TrackState, { mode: "free" }> {
    if (this.track.mode !== "free") {
      this.track = { mode: "free", moving: false, down: false, over: false, pull: null };
    }
    return this.track;
  }

  private async moveFocus(dir: Direction): Promise<void> {
    if (this.track.mode === "free") {
      // Focus carries on from where the cursor is pointing.
      await this.host.command({ type: "focus-at", x: this.x, y: this.y });
    }
    await this.host.act({ type: "move", dir });
    if (this.track.mode === "free" && this.track.moving) {
      return;
    }
    const goal = this.host.focusPoint;
    this.track = goal ? { mode: "gliding", goal } : { mode: "attached" };
  }

  private glide(goal: Point, seconds: number): void {
    const share = 1 - (1 - GLIDE) ** (seconds * 60);
    this.x += (goal.x - this.x) * share;
    this.y += (goal.y - this.y) * share;
    if (Math.hypot(goal.x - this.x, goal.y - this.y) < 1) {
      this.x = goal.x;
      this.y = goal.y;
      this.track = { mode: "attached" };
    }
    this.draw();
  }

  private leave(): void {
    this.host.cue("back");
    this.host.close(this);
    if (this.track.mode === "free") {
      void this.host.act({ type: "focus-at", x: this.x, y: this.y });
    }
  }

  private pushEdges(x: number, y: number): void {
    const push = {
      x: (x < 0 && this.x < EDGE) || (x > 0 && this.x > innerWidth - EDGE) ? x : 0,
      y: (y < 0 && this.y < EDGE) || (y > 0 && this.y > innerHeight - EDGE) ? y : 0,
    };
    const scrolling = push.x !== 0 || push.y !== 0;
    if (scrolling || this.scrolling) {
      void this.host.command({
        type: "scroll",
        x: push.x * EDGE_SCROLL,
        y: push.y * EDGE_SCROLL,
        land: false,
      });
    }
    this.scrolling = scrolling;
  }

  private hover(): void {
    const now = performance.now();
    if (now - this.lastHover < HOVER_EVERY_MS) {
      return;
    }
    this.lastHover = now;
    this.point("move");
  }

  private command(phase: "move" | "down" | "up" | "context"): AgentCommand {
    return { type: "pointer", phase, x: this.x, y: this.y };
  }

  private point(phase: "move" | "down" | "up" | "context"): void {
    void this.host.command(this.command(phase)).then((reply) => {
      if (reply?.outcome.type === "pointed" && this.track.mode === "free") {
        this.track.over = reply.outcome.over;
        this.track.pull = reply.outcome.pull;
        this.draw();
      }
    });
  }

  private draw(): void {
    // Answers from the page can arrive after a menu has opened on top.
    if (this.covered) {
      this.host.ui.hideCursor();
      return;
    }
    const over = this.track.mode !== "free" || this.track.over;
    const down = this.track.mode === "free" && this.track.down;
    this.host.ui.moveCursor(this.x, this.y, { over, down });
  }
}
