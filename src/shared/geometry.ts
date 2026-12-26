import { type Direction } from "../pad/buttons.ts";

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Candidate<T> {
  item: T;
  rect: Rect;
  /** Stays put while the page scrolls: headers, sidebars, floating buttons. */
  pinned?: boolean;
}

export function toRect({ left, top, right, bottom }: Rect): Rect {
  return { left, top, right, bottom };
}

export function contains(outer: Rect, inner: Rect, slack = 1): boolean {
  return (
    outer.left <= inner.left + slack &&
    outer.top <= inner.top + slack &&
    outer.right >= inner.right - slack &&
    outer.bottom >= inner.bottom - slack
  );
}

export function area(rect: Rect): number {
  return Math.max(0, rect.right - rect.left) * Math.max(0, rect.bottom - rect.top);
}

export function intersection(a: Rect, b: Rect): Rect {
  return {
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  };
}

/** Shared area relative to the larger rect: 1 means they are the same box. */
export function similarity(a: Rect, b: Rect): number {
  const larger = Math.max(area(a), area(b));
  return larger === 0 ? 0 : area(intersection(a, b)) / larger;
}

export function center(rect: Rect): { x: number; y: number } {
  return { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 };
}

/** The empty space between two boxes, 0 if they touch. */
export function gap(a: Rect, b: Rect): number {
  const x = Math.max(0, a.left - b.right, b.left - a.right);
  const y = Math.max(0, a.top - b.bottom, b.top - a.bottom);
  return Math.hypot(x, y);
}

/** A rect seen along the direction of travel: `near` faces the source, `start`/`end` run across. */
interface Span {
  near: number;
  far: number;
  start: number;
  end: number;
}

function along(rect: Rect, dir: Direction): Span {
  const across =
    dir === "down" || dir === "up"
      ? { start: rect.left, end: rect.right, low: rect.top, high: rect.bottom }
      : { start: rect.top, end: rect.bottom, low: rect.left, high: rect.right };
  const { start, end, low, high } = across;
  return dir === "down" || dir === "right"
    ? { near: low, far: high, start, end }
    : { near: -high, far: -low, start, end };
}

const IN_LINE_WEIGHT = 0.3;
const OFF_LINE_WEIGHT = 2;
/** Sideways, anything in the same row beats anything outside it. */
const OFF_ROW_PENALTY = 5_000;

const BESIDE_PENALTY = 300;
const PINNED_PENALTY = 100_000;
const DIVE_BONUS = -10_000;

function overlap(a: Span, b: Span): number {
  return Math.min(a.end, b.end) - Math.max(a.start, b.start);
}

/**
 * Orders candidates from best to worst for a move in `dir`, leaving out those not in that
 * direction. Based on Android's FocusFinder: what lies in line with the source wins, then distance.
 *
 * `anchor` is where the user is "travelling" on the cross axis, so passing through a wide item does
 * not lose the column.
 */
export function rankCandidates<T>(
  source: Rect,
  dir: Direction,
  candidates: readonly Candidate<T>[],
  options: { anchor?: number; sourcePinned?: boolean; sameRow?: boolean; viewport?: Rect } = {},
): Candidate<T>[] {
  const vertical = dir === "up" || dir === "down";
  const from = along(source, dir);
  const anchor = Math.min(
    from.end,
    Math.max(from.start, options.anchor ?? (from.start + from.end) / 2),
  );
  const scored: { candidate: Candidate<T>; score: number }[] = [];
  const inside: Candidate<T>[] = [];
  let hasRowNeighbour = false;

  for (const candidate of candidates) {
    if (
      !vertical &&
      options.viewport &&
      (candidate.rect.bottom <= options.viewport.top ||
        candidate.rect.top >= options.viewport.bottom)
    ) {
      continue;
    }
    const to = along(candidate.rect, dir);
    if (contains(source, candidate.rect) && area(candidate.rect) < area(source) * 0.95) {
      inside.push(candidate);
      continue;
    }
    if (
      vertical &&
      !contains(candidate.rect, source) &&
      Math.min(source.bottom, candidate.rect.bottom) - Math.max(source.top, candidate.rect.top) >
        (source.bottom - source.top) / 2
    ) {
      hasRowNeighbour = true;
    }
    const smaller = Math.min(from.far - from.near, to.far - to.near);
    // Neighbours on the same line can differ by a few pixels; they are not "below" each other.
    const isAhead = to.near >= from.near + smaller / 2 && to.far > from.far;
    const wraps =
      contains(candidate.rect, source) && (dir === "up" || dir === "left") && to.far > from.far;
    if (!isAhead && !wraps) {
      continue;
    }
    const ahead = wraps ? to.far - from.far : Math.max(0, to.near - from.far);
    const sideways = Math.max(0, to.start - anchor, anchor - to.end);
    const inLine = overlap(from, to) > 1;
    let score = ahead + sideways * (inLine ? IN_LINE_WEIGHT : OFF_LINE_WEIGHT);
    if (!inLine && !vertical) {
      if (options.sameRow) {
        continue;
      }
      score += OFF_ROW_PENALTY;
    }
    if (vertical && !inLine && to.near < from.far - 1) {
      // Beside the source and only reaching a little further, so not really above or below it.
      score += BESIDE_PENALTY;
    }
    if (vertical && candidate.pinned && !options.sourcePinned) {
      score += PINNED_PENALTY;
    }
    scored.push({ candidate, score });
  }

  // Controls inside a focused card: in a list, right is free, so it leads in. In a grid, right goes
  // to the next card, so down does.
  const mayDive =
    dir === "right" ? !scored.some(({ score }) => score < OFF_ROW_PENALTY) : dir === "down";
  if (mayDive && (dir === "right" || hasRowNeighbour)) {
    for (const candidate of inside) {
      scored.push({
        candidate,
        score:
          DIVE_BONUS + candidate.rect.top - source.top + (candidate.rect.left - source.left) / 1000,
      });
    }
  }

  return scored.sort((a, b) => a.score - b.score).map(({ candidate }) => candidate);
}
