import { type Rect, toRect } from "../shared/geometry.ts";
import { attachStyle, HOST_TAG } from "./dom.ts";

const STYLES = `
:host { all: initial; }
[popover] {
  position: fixed; inset: 0; width: 100vw; height: 100vh; margin: 0; padding: 0; border: 0;
  background: none; overflow: hidden; pointer-events: none;
}
.ring {
  position: absolute; left: 0; top: 0; box-sizing: border-box; contain: layout style; opacity: 0;
  border: 3px solid #4c9dff; box-shadow: 0 0 0 2px #fffffff2;
}
/* A layer of its own. Without one, each step it takes makes the browser sort out all the page's layers. */
.ring.on { opacity: 1; will-change: transform; }
/* Into a video it fades. The bar shows where the pad is from there on. */
.ring { transition: opacity 0s; }
.ring.fading { transition: opacity 200ms ease-out; }
.ring.editing { border-color: #35d07f; }
`;

const GAP = 5;
const FLIGHT_MS = 130;
const EFFECT_MS = 140;
const FADE_MS = 200;

export type RingEffect = "press" | "bump";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

/** Draws the focus ring and keeps it on its target, in the top layer so nothing covers it. */
export class Ring {
  private readonly host = document.createElement(HOST_TAG);
  private readonly layer = document.createElement("div");
  private readonly ring = document.createElement("div");
  private readonly locate: () => Rect | null;
  private target: Element | null = null;
  private shown: Rect | null = null;
  /** Where the current move began. The end is wherever the target is by then. */
  private flight: { from: Rect; since: number } | null = null;
  private drawn: string | null = null;
  private frame = 0;
  /** What the ring last faded into, which is where it comes back from. */
  private fadedInto: Element | null = null;
  private fade = 0;

  constructor(locate: () => Rect | null) {
    this.locate = locate;
    this.layer.popover = "manual";
    this.ring.className = "ring";
    this.layer.append(this.ring);
    const root = this.host.attachShadow({ mode: "closed" });
    attachStyle(root, STYLES);
    root.append(this.layer);
  }

  show(target: Element): void {
    if (!this.host.isConnected) {
      document.documentElement.append(this.host);
    }
    if (!this.layer.matches(":popover-open")) {
      this.layer.showPopover();
    }
    if (this.target !== target) {
      this.target = target;
      const { borderRadius } = getComputedStyle(target);
      this.ring.style.borderRadius =
        borderRadius === "0px" ? "8px" : `calc(${borderRadius} + ${GAP}px)`;
      const from = this.fadedInto?.isConnected
        ? toRect(this.fadedInto.getBoundingClientRect())
        : this.shown;
      if (from && !reducedMotion.matches) {
        this.flight = { from, since: performance.now() };
      }
      this.fadedInto = null;
      clearTimeout(this.fade);
    }
    this.ring.classList.add("on");
    this.frame ||= requestAnimationFrame((now) => this.follow(now));
  }

  /** Goes into a video and fades there, and the next `show` starts from it. */
  fadeInto(target: Element): void {
    if (this.fadedInto === target) {
      return;
    }
    const wasShown = this.isShown();
    if (wasShown) {
      this.show(target);
    }
    this.fadedInto = target;
    this.target = null;
    this.ring.classList.add("fading");
    this.ring.classList.remove("on", "editing");
    clearTimeout(this.fade);
    this.fade = window.setTimeout(() => this.rest(), wasShown ? FADE_MS : 0);
  }

  hide(): void {
    this.fadedInto = null;
    clearTimeout(this.fade);
    this.ring.classList.remove("on", "editing", "fading");
    this.rest();
  }

  private rest(): void {
    this.target = null;
    this.shown = null;
    this.flight = null;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  isShown(): boolean {
    return this.target !== null;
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
    if (reducedMotion.matches) {
      return;
    }
    // On the layer, so it adds to the ring's own movement instead of replacing it.
    const { shown } = this;
    const origin = shown
      ? `${(shown.left + shown.right) / 2}px ${(shown.top + shown.bottom) / 2}px`
      : "center";
    const middle = effect === "press" ? { scale: "0.985" } : { translate: `${x * 6}px ${y * 6}px` };
    this.layer.style.transformOrigin = origin;
    this.layer.animate([{}, middle, {}], { duration: EFFECT_MS, easing: "ease-out" });
  }

  private follow(now: number): void {
    this.frame = requestAnimationFrame((next) => this.follow(next));
    const goal = this.locate();
    if (!goal) {
      return;
    }
    let rect = goal;
    if (this.flight) {
      const progress = (now - this.flight.since) / FLIGHT_MS;
      if (progress >= 1) {
        this.flight = null;
      } else {
        const { from } = this.flight;
        const share = 1 - (1 - Math.max(0, progress)) ** 3;
        rect = {
          left: mix(from.left, goal.left, share),
          top: mix(from.top, goal.top, share),
          right: mix(from.right, goal.right, share),
          bottom: mix(from.bottom, goal.bottom, share),
        };
      }
    }
    this.shown = rect;
    this.draw(rect);
  }

  private draw(rect: Rect): void {
    // Kept inside the screen, so the ring around something edge to edge still shows.
    const left = Math.round(Math.max(3, rect.left - GAP));
    const top = Math.round(Math.max(3, rect.top - GAP));
    const width = Math.round(Math.min(innerWidth - 3, rect.right + GAP)) - left;
    const height = Math.round(Math.min(innerHeight - 3, rect.bottom + GAP)) - top;
    const isInView = width > 0 && height > 0;
    // Off screen every place is the same, so scrolling on costs nothing.
    const next = isInView ? `${left} ${top} ${width} ${height}` : "";
    if (next === this.drawn) {
      return;
    }
    this.drawn = next;
    const { style } = this.ring;
    style.visibility = isInView ? "visible" : "hidden";
    if (!isInView) {
      return;
    }
    style.transform = `translate(${left}px, ${top}px)`;
    style.width = `${width}px`;
    style.height = `${height}px`;
  }
}
