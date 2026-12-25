import { type Rect } from "../shared/geometry.ts";
import { HOST_TAG } from "./dom.ts";

const STYLES = `
:host { all: initial; }
[popover] {
  position: fixed; inset: 0; width: 100vw; height: 100vh; margin: 0; padding: 0; border: 0;
  background: none; overflow: hidden; pointer-events: none;
}
.ring {
  position: absolute; left: 0; top: 0; box-sizing: border-box; opacity: 0;
  border: 3px solid #fff;
  box-shadow: 0 0 0 2px #0b0d12, inset 0 0 0 1.5px #0b0d12, 0 0 0 5px #4c9dff, 0 0 26px 6px #4c9dff80;
  transition: opacity 140ms ease-out;
}
.ring.small {
  border-width: 2px;
  box-shadow: 0 0 0 1px #0b0d12, inset 0 0 0 1px #0b0d12, 0 0 0 4px #4c9dff, 0 0 18px 4px #4c9dff80;
}
.ring.on { opacity: 1; }
.ring.editing { box-shadow: 0 0 0 2px #0b0d12, inset 0 0 0 1.5px #0b0d12, 0 0 0 5px #35d07f, 0 0 26px 6px #35d07f80; }
.ring.press { animation: press 170ms ease-out; }
.ring.bump { animation: bump 190ms ease-out; }
@keyframes press { 45% { scale: 0.965; } }
@keyframes bump { 35% { translate: var(--bump-x) var(--bump-y); } }
@media (prefers-reduced-motion: reduce) { .ring { animation: none !important; } }
`;

const GAP = 5;
/** Around a word in a line of text, a full ring would cover its neighbours. */
const SMALL_GAP = 3;
const SMALL_HEIGHT = 30;
const EASE = 0.42;

export type RingEffect = "press" | "bump";

/** Draws the focus ring and keeps it on its element, in the top layer so nothing covers it. */
export class Ring {
  private readonly host = document.createElement(HOST_TAG);
  private readonly layer = document.createElement("div");
  private readonly ring = document.createElement("div");
  private readonly locate: () => Rect | null;
  private element: Element | null = null;
  private shown: Rect | null = null;
  private radius = "";
  private frame = 0;

  constructor(locate: () => Rect | null) {
    this.locate = locate;
    this.layer.popover = "manual";
    this.ring.className = "ring";
    this.layer.append(this.ring);
    const root = this.host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(STYLES);
    root.adoptedStyleSheets = [sheet];
    root.append(this.layer);
  }

  show(element: Element): void {
    if (!this.host.isConnected) {
      document.documentElement.append(this.host);
    }
    if (this.element !== element) {
      this.radius = getComputedStyle(element).borderRadius;
    }
    this.element = element;
    if (!this.layer.matches(":popover-open")) {
      this.layer.showPopover();
    }
    this.ring.classList.add("on");
    this.frame ||= requestAnimationFrame(() => this.follow());
  }

  hide(): void {
    this.ring.classList.remove("on", "editing");
    this.element = null;
    this.shown = null;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  setEditing(editing: boolean): void {
    this.ring.classList.toggle("editing", editing);
  }

  /** Back to the front, after the page has put something else in the top layer. */
  raise(): void {
    if (this.layer.matches(":popover-open")) {
      this.layer.hidePopover();
      this.layer.showPopover();
    }
  }

  play(effect: RingEffect, x = 0, y = 0): void {
    this.ring.style.setProperty("--bump-x", `${x * 7}px`);
    this.ring.style.setProperty("--bump-y", `${y * 7}px`);
    this.ring.classList.remove("press", "bump");
    // Reading layout restarts an animation that is already running.
    this.ring.getBoundingClientRect();
    this.ring.classList.add(effect);
  }

  private follow(): void {
    this.frame = requestAnimationFrame(() => this.follow());
    const goal = this.locate();
    if (!goal) {
      return;
    }
    const from = this.shown;
    const ease = (now: number, next: number): number =>
      Math.abs(next - now) < 0.5 ? next : now + (next - now) * EASE;
    this.shown = from
      ? {
          left: ease(from.left, goal.left),
          top: ease(from.top, goal.top),
          right: ease(from.right, goal.right),
          bottom: ease(from.bottom, goal.bottom),
        }
      : goal;
    // Kept inside the screen, so the ring around something edge to edge still shows.
    const small = goal.bottom - goal.top < SMALL_HEIGHT;
    const gap = small ? SMALL_GAP : GAP;
    this.ring.classList.toggle("small", small);
    const left = Math.max(3, this.shown.left - gap);
    const top = Math.max(3, this.shown.top - gap);
    const right = Math.min(innerWidth - 3, this.shown.right + gap);
    const bottom = Math.min(innerHeight - 3, this.shown.bottom + gap);
    const { style } = this.ring;
    style.left = `${left}px`;
    style.top = `${top}px`;
    style.width = `${Math.max(0, right - left)}px`;
    style.height = `${Math.max(0, bottom - top)}px`;
    style.visibility = right > left && bottom > top ? "visible" : "hidden";
    style.borderRadius = this.radius === "0px" ? `${gap + 3}px` : `calc(${this.radius} + ${gap}px)`;
  }
}
