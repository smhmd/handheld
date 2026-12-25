import { type Rect } from "../shared/geometry.ts";
import { HOST_TAG } from "./dom.ts";

/**
 * The ring is eight fixed pieces, four corners and four sides, that are only ever moved and
 * stretched. That keeps its animation on the compositor: it stays smooth while the page is busy,
 * and resizing never repaints anything.
 */

const STROKE = 7;
const GAP = 4;
const DURATION_MS = 190;
const EASING = "cubic-bezier(0.22, 0.9, 0.3, 1)";
/** Frames without change before checking less often. */
const RESTING_FRAMES = 30;
const RESTING_INTERVAL = 8;

// From the outside in: accent, white, and a dark line so it shows on white pages.
const BANDS = "#4c9dff 0 2.5px, #fff 2.5px 5.5px, #0b0d12 5.5px 7px";
const EDITING_BANDS = BANDS.replace("#4c9dff", "#35d07f");

const STYLES = `
:host { all: initial; }
[popover] {
  position: fixed; inset: 0; width: 100vw; height: 100vh; margin: 0; padding: 0; border: 0;
  background: none; overflow: hidden; pointer-events: none;
}
.ring { position: absolute; left: 0; top: 0; opacity: 0; transition: opacity 120ms; will-change: transform; --bands: ${BANDS}; }
.ring.editing { --bands: ${EDITING_BANDS}; }
.ring.on { opacity: 1; }
.piece { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; }
.side { width: 1px; height: ${STROKE}px; background: linear-gradient(to bottom, var(--bands)); }
.side.flip { background: linear-gradient(to top, var(--bands)); }
.side.tall { width: ${STROKE}px; height: 1px; background: linear-gradient(to right, var(--bands)); }
.side.tall.flip { background: linear-gradient(to left, var(--bands)); }
.corner { width: var(--r); height: var(--r); overflow: hidden; }
.corner::before {
  content: ""; position: absolute; width: calc(2 * var(--r)); height: calc(2 * var(--r)); border-radius: 50%;
  box-sizing: border-box; border: 2.5px solid #4c9dff;
  box-shadow: inset 0 0 0 3px #fff, inset 0 0 0 4.5px #0b0d12;
}
.editing .corner::before { border-color: #35d07f; }
.corner.right::before { right: 0; }
.corner.bottom::before { bottom: 0; }
`;

export type RingEffect = "press" | "bump";

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Placement = (box: Box, r: number) => string;

const PIECES: { className: string; place: Placement }[] = [
  { className: "corner", place: ({ x, y }) => `translate(${x}px, ${y}px)` },
  {
    className: "corner right",
    place: ({ x, y, width }, r) => `translate(${x + width - r}px, ${y}px)`,
  },
  {
    className: "corner bottom",
    place: ({ x, y, height }, r) => `translate(${x}px, ${y + height - r}px)`,
  },
  {
    className: "corner right bottom",
    place: ({ x, y, width, height }, r) => `translate(${x + width - r}px, ${y + height - r}px)`,
  },
  {
    className: "side",
    place: ({ x, y, width }, r) => `translate(${x + r}px, ${y}px) scaleX(${width - 2 * r})`,
  },
  {
    className: "side flip",
    place: ({ x, y, width, height }, r) =>
      `translate(${x + r}px, ${y + height - STROKE}px) scaleX(${width - 2 * r})`,
  },
  {
    className: "side tall",
    place: ({ x, y, height }, r) => `translate(${x}px, ${y + r}px) scaleY(${height - 2 * r})`,
  },
  {
    className: "side tall flip",
    place: ({ x, y, width, height }, r) =>
      `translate(${x + width - STROKE}px, ${y + r}px) scaleY(${height - 2 * r})`,
  },
];

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

/** Draws the focus ring and keeps it on its target, in the top layer so nothing covers it. */
export class Ring {
  private readonly host = document.createElement(HOST_TAG);
  private readonly layer = document.createElement("div");
  private readonly ring = document.createElement("div");
  private readonly pieces = PIECES.map(({ className, place }) => {
    const element = document.createElement("div");
    element.className = `piece ${className}`;
    return { element, place };
  });
  private readonly locate: () => Rect | null;
  private target: Element | null = null;
  /** Where the ring belongs now. Null while hidden. */
  private goal: Box | null = null;
  private flight: { from: Box; animation: Animation } | null = null;
  private frame = 0;
  private rested = 0;

  constructor(locate: () => Rect | null) {
    this.locate = locate;
    this.layer.popover = "manual";
    this.ring.className = "ring";
    this.ring.append(...this.pieces.map(({ element }) => element));
    this.layer.append(this.ring);
    const root = this.host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(STYLES);
    root.adoptedStyleSheets = [sheet];
    root.append(this.layer);
    addEventListener("scroll", () => this.stir(), { capture: true, passive: true });
  }

  show(target: Element): void {
    if (!this.host.isConnected) {
      document.documentElement.append(this.host);
    }
    if (!this.layer.matches(":popover-open")) {
      this.layer.showPopover();
    }
    const previous = this.target;
    this.target = target;
    const goal = this.measure();
    if (goal && previous !== target) {
      const from = this.goal && this.seen();
      this.goal = goal;
      this.settle();
      if (from) {
        this.fly(from);
      }
    }
    this.ring.classList.add("on");
    this.stir();
    this.frame ||= requestAnimationFrame(() => this.follow());
  }

  hide(): void {
    this.ring.classList.remove("on", "editing");
    this.flight?.animation.cancel();
    this.flight = null;
    this.target = null;
    this.goal = null;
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
    const { goal } = this;
    if (!goal || reducedMotion.matches) {
      return;
    }
    this.ring.style.transformOrigin = `${goal.width / 2}px ${goal.height / 2}px`;
    // Separate properties from the transform that tracks the target, so neither disturbs the other.
    const middle = effect === "press" ? { scale: "0.97" } : { translate: `${x * 7}px ${y * 7}px` };
    const rest = effect === "press" ? { scale: "1" } : { translate: "0 0" };
    this.ring.animate([rest, middle, rest], { duration: 170, easing: "ease-out" });
  }

  private measure(): Box | null {
    const rect = this.locate();
    if (!rect) {
      return null;
    }
    // Kept inside the screen, so the ring around something edge to edge still shows.
    const left = Math.max(1, rect.left - GAP - STROKE + 3);
    const top = Math.max(1, rect.top - GAP - STROKE + 3);
    const right = Math.min(innerWidth - 1, rect.right + GAP + STROKE - 3);
    const bottom = Math.min(innerHeight - 1, rect.bottom + GAP + STROKE - 3);
    return { x: left, y: top, width: right - left, height: bottom - top };
  }

  /** Where the ring appears at this instant, part-way through a flight or not. */
  private seen(): Box | null {
    const { goal, flight } = this;
    const progress = flight?.animation.effect?.getComputedTiming().progress;
    if (!goal || !flight || progress === null || progress === undefined) {
      return goal;
    }
    return {
      x: goal.x + mix(flight.from.x, 0, progress),
      y: goal.y + mix(flight.from.y, 0, progress),
      width: mix(flight.from.width, goal.width, progress),
      height: mix(flight.from.height, goal.height, progress),
    };
  }

  private radius({ width, height }: Box): number {
    return Math.max(STROKE, Math.min(14, width / 2, height / 2));
  }

  /** Puts every piece where the goal says. The whole ring is moved to follow scrolling. */
  private settle(): void {
    const { goal } = this;
    if (!goal) {
      return;
    }
    const r = this.radius(goal);
    this.ring.style.setProperty("--r", `${r}px`);
    this.ring.style.transform = `translate(${goal.x}px, ${goal.y}px)`;
    this.ring.style.visibility = goal.width > 0 && goal.height > 0 ? "visible" : "hidden";
    for (const { element, place } of this.pieces) {
      element.style.transform = place({ ...goal, x: 0, y: 0 }, r);
    }
  }

  private fly(seen: Box): void {
    const { goal } = this;
    this.flight?.animation.cancel();
    this.flight = null;
    if (!goal || reducedMotion.matches) {
      return;
    }
    // Relative to the goal, so a page that scrolls underneath carries the flight along.
    const from = { ...seen, x: seen.x - goal.x, y: seen.y - goal.y };
    const r = this.radius(goal);
    const animations = this.pieces.map(({ element, place }) =>
      element.animate(
        [{ transform: place(from, r) }, { transform: place({ ...goal, x: 0, y: 0 }, r) }],
        {
          duration: DURATION_MS,
          easing: EASING,
        },
      ),
    );
    const [animation] = animations;
    if (animation) {
      this.flight = { from, animation };
    }
  }

  private stir(): void {
    this.rested = 0;
  }

  private follow(): void {
    this.frame = requestAnimationFrame(() => this.follow());
    this.rested += 1;
    if (this.rested > RESTING_FRAMES && this.rested % RESTING_INTERVAL !== 0) {
      return;
    }
    const next = this.measure();
    const { goal } = this;
    if (
      !next ||
      (goal &&
        next.x === goal.x &&
        next.y === goal.y &&
        next.width === goal.width &&
        next.height === goal.height)
    ) {
      return;
    }
    this.stir();
    this.goal = next;
    this.settle();
  }
}
