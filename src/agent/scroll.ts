import { center, toRect, type Rect } from "../shared/geometry.ts";
import { ancestors, hit, parentOf, viewport } from "./dom.ts";

/** Fraction of the remaining distance covered per 60 Hz frame. */
const EASE = 0.24;
/** Focus is kept this far from the edges of the screen, so what comes next is already visible. */
const MARGIN_Y = 0.22;
const MARGIN_X = 0.08;
const INERTIA_SECONDS = 0.05;
/** Letting go means stop, softened only enough not to jolt. */
const STOP_SECONDS = 0.02;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function rootScroller(): Element {
  return document.scrollingElement ?? document.documentElement;
}

function isRoot(element: Element): boolean {
  return element === rootScroller() || element === document.documentElement;
}

/** Whether scrolling this element scrolls the whole page rather than a panel or sidebar. */
export function isPageScroller(element: Element): boolean {
  return isRoot(element) || element === document.body;
}

function scrolls(value: string): boolean {
  return value === "auto" || value === "scroll" || value === "overlay";
}

/**
 * Sizes are reported rounded while positions are not, so on scaled displays a container at its very
 * end can seem to have a couple of pixels to go.
 */
const ROUNDING = 3;

/** Containers that turned out not to move, whatever their styles say. Asked again after a while. */
const immovable = new WeakMap<Element, number>();
const IMMOVABLE_MS = 3000;

export function canScroll(element: Element, x: number, y: number): boolean {
  if (performance.now() - (immovable.get(element) ?? -Infinity) < IMMOVABLE_MS) {
    return false;
  }
  if (
    element === document.body &&
    element !== rootScroller() &&
    getComputedStyle(document.documentElement).overflowY === "visible"
  ) {
    // The browser gives the body's scrolling to the window, so moving the body does nothing.
    return false;
  }
  const room =
    (y < 0 && element.scrollTop > ROUNDING) ||
    (y > 0 && element.scrollTop < element.scrollHeight - element.clientHeight - ROUNDING) ||
    (x < 0 && element.scrollLeft > ROUNDING) ||
    (x > 0 && element.scrollLeft < element.scrollWidth - element.clientWidth - ROUNDING);
  if (!room) {
    return false;
  }
  const style = getComputedStyle(element);
  if (isRoot(element)) {
    return (y === 0 ? style.overflowX : style.overflowY) !== "hidden";
  }
  return scrolls(y === 0 ? style.overflowX : style.overflowY);
}

/** How much further an element can be scrolled up or down. */
export function roomIn(element: Element, y: number): number {
  return y < 0
    ? element.scrollTop
    : element.scrollHeight - element.clientHeight - element.scrollTop;
}

/** The thing the user means to scroll: around the focus, else what is mid-screen, else the page. */
export function scrollerFor(from: Element | null, x: number, y: number): Element | null {
  const middle = hit(innerWidth / 2, innerHeight / 2);
  for (const start of [from, middle]) {
    for (let element = start; element; element = parentOf(element)) {
      if (canScroll(element, x, y)) {
        return element;
      }
    }
  }
  return canScroll(rootScroller(), x, y) ? rootScroller() : null;
}

/** How far the page itself is scrolled, or will be. */
export function pageScroll(
  goal: (scroller: Element) => { x: number; y: number } = (element) => ({
    x: element.scrollLeft,
    y: element.scrollTop,
  }),
): { x: number; y: number } {
  return goal(rootScroller());
}

export function canPageScroll(): boolean {
  return canScroll(rootScroller(), 0, 1) || canScroll(rootScroller(), 0, -1);
}

/** The way an element scrolls its contents, if it has more of them than it shows. */
export function scrollsAlong(element: Element, style: CSSStyleDeclaration): "x" | "y" | null {
  if (scrolls(style.overflowY) && element.scrollHeight - element.clientHeight > ROUNDING) {
    return "y";
  }
  return scrolls(style.overflowX) && element.scrollWidth - element.clientWidth > ROUNDING
    ? "x"
    : null;
}

/** Headers that slide away are stuck too: a transform just holds them above their place. */
function isStuck(sticky: Element, offset: number): boolean {
  const { top, bottom } = sticky.getBoundingClientRect();
  if (!(top <= offset + 2)) {
    return false;
  }
  // Once its container ends, a sticky element scrolls away with it.
  const container = parentOf(sticky)?.getBoundingClientRect();
  return top >= offset - 2 || !container || container.bottom - bottom > 2;
}

/** A moved or filtered ancestor holds on to fixed elements, which then scroll with it like any other. */
function isHeld(element: Element): boolean {
  for (const parent of ancestors(element)) {
    const { transform, translate, scale, rotate, perspective, filter, backdropFilter, contain } =
      getComputedStyle(parent);
    if (
      [transform, translate, scale, rotate, perspective, filter, backdropFilter].some(
        (value) => value && value !== "none",
      ) ||
      /paint|layout|strict|content/.test(contain)
    ) {
      return true;
    }
  }
  return false;
}

/** Whether an element stays where it is on screen while the page scrolls. */
export function isStuckToScreen(
  element: Element,
  { position, top }: CSSStyleDeclaration = getComputedStyle(element),
): boolean {
  return (
    (position === "fixed" && !isHeld(element)) ||
    (position === "sticky" && isStuck(element, Number.parseFloat(top)))
  );
}

/** The nearest ancestor that sticks to the screen, if any. */
export function pinnedAncestor(
  element: Element,
  known?: Map<Element, Element | null>,
): Element | null {
  const path: Element[] = [];
  let found: Element | null = null;
  for (let current: Element | null = element; current; current = parentOf(current)) {
    const earlier = known?.get(current);
    if (earlier !== undefined) {
      found = earlier;
      break;
    }
    path.push(current);
    if (isStuckToScreen(current)) {
      found = current;
      break;
    }
  }
  for (const visited of path) {
    known?.set(visited, found);
  }
  return found;
}

/** How much of the screen's top and bottom is covered by bars that stay put. */
export function coveredEdges(): { top: number; bottom: number } {
  const measure = (y: number): number => {
    for (const x of [0.5, 0.25, 0.75]) {
      const element = hit(innerWidth * x, y);
      const bar = element && pinnedAncestor(element)?.getBoundingClientRect();
      if (bar && bar.height < innerHeight * 0.35 && bar.width > innerWidth * 0.4) {
        return y < innerHeight / 2 ? bar.bottom : innerHeight - bar.top;
      }
    }
    return 0;
  };
  return { top: Math.max(0, measure(2)), bottom: Math.max(0, measure(innerHeight - 2)) };
}

interface Glide {
  x: number;
  y: number;
}

/** Part of the way there, but always at least a pixel: less is rounded away and never arrives. */
function ease(distance: number, share: number): number {
  return Math.abs(distance) < 2
    ? distance
    : Math.sign(distance) * Math.max(1, Math.abs(distance) * share);
}

/** Moves scroll containers smoothly, and can be given a new destination mid-way. */
export class Scroller {
  /** Space the HUD or keyboard takes at the bottom of the screen. */
  bottomInset = 0;

  private readonly glides = new Map<Element, Glide>();
  private velocity = { x: 0, y: 0 };
  /** Follows `velocity` with a little inertia, so speed never changes abruptly. */
  private speed = { x: 0, y: 0 };
  private rest = { x: 0, y: 0 };
  private driven: { x: Element | null; y: Element | null } = { x: null, y: null };
  private frame = 0;
  private last = 0;
  private readonly focused: () => Element | null;

  constructor(focused: () => Element | null) {
    this.focused = focused;
  }

  /** Where an element will be scrolled to once it rests. */
  goalOf(element: Element): { x: number; y: number } {
    return this.glides.get(element) ?? { x: element.scrollLeft, y: element.scrollTop };
  }

  /** Distance the page has still to travel, so rects can be read as they will be. */
  pending(): { x: number; y: number } {
    const root = rootScroller();
    const glide = this.glides.get(root);
    return glide ? { x: glide.x - root.scrollLeft, y: glide.y - root.scrollTop } : { x: 0, y: 0 };
  }

  /**
   * Distance an element's own scroll containers have still to travel. Stops at a fixed or stuck
   * ancestor so a scrollable sidebar predicts its own scroll, not the page behind it.
   */
  pendingFor(element: Element | null): { x: number; y: number } {
    if (this.glides.size === 0) {
      return { x: 0, y: 0 };
    }
    if (!element) {
      return this.pending();
    }
    let x = 0;
    let y = 0;
    for (let current: Element | null = element; current; current = parentOf(current)) {
      const glide = this.glides.get(current);
      if (glide) {
        x += glide.x - current.scrollLeft;
        y += glide.y - current.scrollTop;
      }
      if (isStuckToScreen(current)) {
        break;
      }
    }
    return { x, y };
  }

  /** Whether anything is on its way to somewhere. */
  isGliding(): boolean {
    return this.glides.size > 0;
  }

  /** In pixels per second. Zero stops. */
  setVelocity(x: number, y: number): void {
    if (x !== 0 || y !== 0) {
      this.glides.clear();
    }
    this.velocity = { x, y };
    this.start();
  }

  by(element: Element, x: number, y: number): { x: number; y: number } {
    const glide = this.glides.get(element) ?? { x: element.scrollLeft, y: element.scrollTop };
    const maxX = Math.max(0, element.scrollWidth - element.clientWidth);
    const maxY = Math.max(0, element.scrollHeight - element.clientHeight);
    const next = {
      x: Math.min(maxX, Math.max(Math.min(0, element.scrollLeft), glide.x + x)),
      y: Math.min(maxY, Math.max(0, glide.y + y)),
    };
    this.glides.set(element, next);
    this.start();
    return { x: next.x - glide.x, y: next.y - glide.y };
  }

  /**
   * Brings an element comfortably into view, in every container it is inside. `raw` is the box to
   * show where that is not its own: a link around a picture has no height.
   */
  reveal(element: Element, raw: Rect = toRect(element.getBoundingClientRect())): void {
    const pending = this.pendingFor(element);
    let rect: Rect = {
      left: raw.left - pending.x,
      right: raw.right - pending.x,
      top: raw.top - pending.y,
      bottom: raw.bottom - pending.y,
    };
    const edges = coveredEdges();
    if (pinnedAncestor(element)) {
      edges.top = 0;
      edges.bottom = 0;
    }
    for (const parent of ancestors(element)) {
      const root = isRoot(parent);
      if (root && parent !== rootScroller()) {
        continue;
      }
      if (
        !canScroll(parent, 0, 1) &&
        !canScroll(parent, 0, -1) &&
        !canScroll(parent, 1, 0) &&
        !canScroll(parent, -1, 0)
      ) {
        continue;
      }
      const box = root ? viewport() : toRect(parent.getBoundingClientRect());
      const area = {
        left: Math.max(0, box.left),
        right: Math.min(innerWidth, box.right),
        top: Math.max(root ? edges.top : 0, box.top),
        bottom: Math.min(
          innerHeight - Math.max(this.bottomInset, root ? edges.bottom : 0),
          box.bottom,
        ),
      };
      const x = nudge(rect.left, rect.right, area.left, area.right, MARGIN_X);
      const y = nudge(rect.top, rect.bottom, area.top, area.bottom, MARGIN_Y);
      // A goal it cannot reach would make it look as if it did not scroll at all.
      const moved = this.by(
        parent,
        canScroll(parent, x, 0) ? x : 0,
        canScroll(parent, 0, y) ? y : 0,
      );
      rect = {
        left: rect.left - moved.x,
        right: rect.right - moved.x,
        top: rect.top - moved.y,
        bottom: rect.bottom - moved.y,
      };
    }
  }

  stop(): void {
    this.glides.clear();
    this.velocity = { x: 0, y: 0 };
    this.speed = { x: 0, y: 0 };
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** Whether the page is still moving after the pad has let go. */
  isCoasting(): boolean {
    return this.speed.x !== 0 || this.speed.y !== 0;
  }

  /** Whether anything is scrolling, by hand or on its way somewhere. */
  isMoving(): boolean {
    return this.frame !== 0;
  }

  private start(): void {
    if (!this.frame) {
      if (this.velocity.x !== 0 || this.velocity.y !== 0) {
        // The first frame must already count, or a light tap on a trigger would do nothing.
        this.speed = { x: this.velocity.x / 4, y: this.velocity.y / 4 };
      }
      this.last = performance.now();
      this.frame = requestAnimationFrame((now) => this.tick(now));
    }
  }

  private tick(now: number): void {
    const frames = Math.min(4, Math.max(0.25, (now - this.last) / (1000 / 60)));
    this.last = now;
    this.drive(frames / 60);
    const share = reducedMotion.matches ? 1 : 1 - (1 - EASE) ** frames;
    for (const [element, goal] of this.glides) {
      const x = goal.x - element.scrollLeft;
      const y = goal.y - element.scrollTop;
      if (!element.isConnected || Math.abs(x) + Math.abs(y) < 1) {
        this.glides.delete(element);
        continue;
      }
      const before = { x: element.scrollLeft, y: element.scrollTop };
      element.scrollBy({
        left: ease(x, share),
        top: ease(y, share),
        behavior: "instant",
      });
      // It would not go further, for example because the page shrank.
      if (element.scrollLeft === before.x && element.scrollTop === before.y) {
        this.glides.delete(element);
        if (Math.abs(x) + Math.abs(y) > ROUNDING * 2) {
          immovable.set(element, now);
        }
      }
    }
    const busy = this.glides.size > 0 || this.speed.x !== 0 || this.speed.y !== 0;
    this.frame = busy ? requestAnimationFrame((next) => this.tick(next)) : 0;
  }

  private drive(seconds: number): void {
    for (const axis of ["x", "y"] as const) {
      const wanted = this.velocity[axis];
      const inertia = wanted === 0 ? STOP_SECONDS : INERTIA_SECONDS;
      const eased =
        this.speed[axis] + (wanted - this.speed[axis]) * (1 - Math.exp(-seconds / inertia));
      const speed = wanted === 0 && Math.abs(eased) < 60 ? 0 : eased;
      this.speed[axis] = speed;
      if (speed === 0) {
        this.driven[axis] = null;
        this.rest[axis] = 0;
        continue;
      }
      const dx = axis === "x" ? speed : 0;
      const dy = axis === "y" ? speed : 0;
      // Keep driving the same container until it runs out, rather than whatever slides under.
      const current = this.driven[axis];
      const element =
        current && canScroll(current, dx, dy) ? current : scrollerFor(this.focused(), dx, dy);
      this.driven[axis] = element;
      if (!element) {
        continue;
      }
      this.rest[axis] += speed * seconds;
      const whole = Math.trunc(this.rest[axis]);
      this.rest[axis] -= whole;
      element.scrollBy({
        left: axis === "x" ? whole : 0,
        top: axis === "y" ? whole : 0,
        behavior: "instant",
      });
    }
  }
}

/** The scroll that brings [start, end] inside an area, keeping a margin. Oversized items show their start. */
export function nudge(
  start: number,
  end: number,
  from: number,
  to: number,
  margin: number,
): number {
  const space = (to - from) * margin;
  if (end - start > to - from - space * 2) {
    const fits = end - start <= to - from;
    if (fits) {
      return start < from ? start - from : end > to ? end - to : 0;
    }
    return start < from || start > to - space ? start - from : 0;
  }
  if (start < from + space) {
    return start - from - space;
  }
  return end > to - space ? end - to + space : 0;
}

export function isOnScreen(rect: Rect, bottomInset = 0): boolean {
  const { x, y } = center(rect);
  return (
    rect.bottom > 0 &&
    rect.top < innerHeight - bottomInset &&
    x >= 0 &&
    x <= innerWidth &&
    // Tall items count while a fair part of them shows.
    (y >= 0 || rect.bottom > innerHeight * 0.3) &&
    (y <= innerHeight || rect.top < innerHeight * 0.7)
  );
}
