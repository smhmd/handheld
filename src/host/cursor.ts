import { type Button, type Direction } from "../pad/buttons.ts";
import { type PadFrame } from "../pad/reader.ts";
import { type AgentCommand } from "../shared/messages.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { type Prompt } from "./ui.ts";

const SPEED = 1050;
/** Over something clickable the cursor slows down, which makes small targets easy to stop on. */
const FRICTION = 0.45;
const EDGE = 26;
const EDGE_SCROLL = 900;
const HOVER_EVERY_MS = 40;

/** Free movement, for canvases, maps and widgets that focus cannot reach. */
export class CursorLayer implements Layer {
  readonly name = "cursor";
  readonly scrolls = true;
  private readonly host: HostApi;
  private x = innerWidth / 2;
  private y = innerHeight / 2;
  private over = false;
  private down = false;
  private moving = false;
  private pull: { x: number; y: number } | null = null;
  private lastHover = 0;
  private scrolling = false;
  private covered = false;

  constructor(host: HostApi) {
    this.host = host;
    this.draw();
  }

  prompts(): Prompt[] {
    return [
      { glyphs: ["a"], label: "Click, hold to drag" },
      { glyphs: ["x"], label: "Right click" },
      { glyphs: ["b"], label: "Exit cursor" },
    ];
  }

  press(button: Button): boolean {
    switch (button) {
      case "a":
        this.down = true;
        this.host.cue("select");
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
    if (button === "a" && this.down) {
      this.down = false;
      void this.host.act(this.command("up"));
      this.draw();
    }
  }

  /** The D-pad means focus, so using it goes back there. */
  step(_dir: Direction, stick: boolean): void {
    if (!stick) {
      this.leave();
    }
  }

  tick(frame: PadFrame, seconds: number): void {
    const { x, y } = frame.left;
    const wasMoving = this.moving;
    this.moving = x !== 0 || y !== 0;
    if (this.moving) {
      const length = Math.hypot(x, y);
      const speed =
        SPEED *
        length ** 0.8 *
        this.host.settings.cursorSpeed *
        (this.over && !this.down ? FRICTION : 1);
      this.x = Math.min(innerWidth - 1, Math.max(0, this.x + x * speed * seconds));
      this.y = Math.min(innerHeight - 1, Math.max(0, this.y + y * speed * seconds));
      this.draw();
      this.hover();
    } else if (wasMoving && this.pull && !this.down) {
      // Let go near a target: settle on it.
      this.x += this.pull.x;
      this.y += this.pull.y;
      this.pull = null;
      this.draw();
      this.point("move");
    }
    this.pushEdges(x, y);
  }

  onTop(isOnTop: boolean): void {
    this.covered = !isOnTop;
    this.draw();
  }

  closed(): void {
    this.covered = true;
    if (this.down) {
      this.point("up");
    }
    this.host.ui.hideCursor();
  }

  private leave(): void {
    this.host.cue("back");
    this.host.close(this);
    void this.host.command({ type: "focus-at", x: this.x, y: this.y });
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
      if (reply?.outcome.type === "pointed") {
        this.over = reply.outcome.over;
        this.pull = reply.outcome.pull;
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
    this.host.ui.moveCursor(this.x, this.y, { over: this.over, down: this.down });
  }
}
