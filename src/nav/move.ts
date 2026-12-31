import { type Direction } from "../pad/buttons.ts";
import { center, intersection, type Rect } from "../shared/geometry.ts";
import { type NavMap, type Place, type Region } from "./map.ts";

export interface Shift {
  x: number;
  y: number;
}

/** Where someone is on the map, and what is known about the page at this moment. */
export interface Position {
  map: NavMap;
  /** The leaf focus is on. Null for something that is on no map, which then goes by its box. */
  at: Place | null;
  rect: Rect;
  /** Where the user is travelling: a column for going up and down, a row for sideways. */
  lane: Rect;
  screen: Rect;
  /** How far each region has moved since the map was drawn. Null is the page itself. */
  shifts: ReadonlyMap<Region | null, Shift>;
  /** Whether focus can really land there. Asked only about what would be chosen. */
  isOpen: (stop: number) => boolean;
  /** Whether what floats over the page is in play. From the page, it is not until the page ends. */
  withFloating: boolean;
  /** Whether the page has nothing more to scroll to that way. */
  isAtEnd: boolean;
}

/** Straight ahead counts as plainly nearer when it is over before the other begins. */
const NEARER = 0.5;

const NO_SHIFT: Shift = { x: 0, y: 0 };

export function isVertical(dir: Direction): boolean {
  return dir === "up" || dir === "down";
}

/** A rect seen along the direction of travel: `near` faces the source, `start`/`end` run across. */
interface Span {
  near: number;
  far: number;
  start: number;
  end: number;
}

function along(rect: Rect, dir: Direction): Span {
  const { start, end, low, high } = isVertical(dir)
    ? { start: rect.left, end: rect.right, low: rect.top, high: rect.bottom }
    : { start: rect.top, end: rect.bottom, low: rect.left, high: rect.right };
  return dir === "down" || dir === "right"
    ? { near: low, far: high, start, end }
    : { near: -high, far: -low, start, end };
}

const shared = (a: Span, b: Span): number => Math.min(a.end, b.end) - Math.max(a.start, b.start);

/** Neighbours on one line can differ by a few pixels; they are not "below" each other. */
export function isAhead(from: Rect, to: Rect, dir: Direction): boolean {
  const [a, b] = [along(from, dir), along(to, dir)];
  return b.near >= a.near + Math.min(a.far - a.near, b.far - b.near) / 2 && b.far > a.far;
}

/** How far on something is, 0 if it already begins beside the source. */
export function distanceTo(from: Rect, to: Rect, dir: Direction): number {
  return Math.max(0, along(to, dir).near - along(from, dir).far);
}

function regionOf(place: Place): Region | null {
  for (let at = place.parent; at; at = at.parent) {
    if (at.region) {
      return at.region;
    }
  }
  return null;
}

/** Where a place is now. */
export function rectNow(place: Place, shifts: Position["shifts"]): Rect {
  const { x, y } = place.region?.floats ? NO_SHIFT : (shifts.get(regionOf(place)) ?? NO_SHIFT);
  const { left, top, right, bottom } = place.rect;
  return { left: left + x, top: top + y, right: right + x, bottom: bottom + y };
}

export function rootOf(place: Place): Place {
  let root = place;
  while (root.parent) {
    root = root.parent;
  }
  return root;
}

export function floats(place: Place): boolean {
  return rootOf(place).region?.floats === true;
}

/** The part of the lane that is still beside or below the source. */
function laneOf({ lane, rect }: Position, dir: Direction): Span {
  const [wanted, own] = [along(lane, dir), along(rect, dir)];
  const start = Math.max(wanted.start, own.start);
  const end = Math.min(wanted.end, own.end);
  if (end > start) {
    return { ...own, start, end };
  }
  const edge = wanted.start >= own.end ? own.end : own.start;
  return { ...own, start: edge, end: edge };
}

/** How far a span lies outside the lane, 0 if any of it is in there. */
const offLane = (lane: Span, to: Span): number =>
  Math.max(0, to.start - lane.end, lane.start - to.end);

/** Whether its own region shows a place, however far that region is scrolled. */
function isShown(place: Place, position: Position): boolean {
  for (let at = place.parent; at; at = at.parent) {
    if (at.region?.scrolls) {
      const { x, y } = center(rectNow(place, position.shifts));
      const box = rectNow(at, position.shifts);
      if (x < box.left || x > box.right || y < box.top || y > box.bottom) {
        return false;
      }
    }
  }
  return true;
}

function isOnScreen(rect: Rect, screen: Rect): boolean {
  const { x, y } = center(rect);
  return x >= screen.left && x <= screen.right && y >= screen.top && y <= screen.bottom;
}

/**
 * Whether a place really lies further that way. The next part of a layout can begin before the last
 * one ends, and without this, holding a direction would go round in circles.
 */
const isOnward = (place: Place, dir: Direction, { rect, shifts }: Position): boolean =>
  isAhead(rect, rectNow(place, shifts), dir);

/** The stop to land on when coming into a place from outside. */
function enter(place: Place, dir: Direction, position: Position): number | null {
  const { shifts, isOpen, screen, map } = position;
  if (place.stop !== null) {
    return isOnward(place, dir, position) && isShown(place, position) && isOpen(place.stop)
      ? place.stop
      : null;
  }
  const last = place.group?.last;
  const lastPlace = last === undefined ? undefined : map.leaves[last];
  // Back in a shelf or a sidebar, people expect to be where they were in it.
  const isKept = isVertical(dir)
    ? place.region?.scrolls === "x"
    : place.region !== undefined || place.axis === "y";
  if (
    isKept &&
    last !== undefined &&
    lastPlace &&
    isOnward(lastPlace, dir, position) &&
    isShown(lastPlace, position) &&
    isOnScreen(rectNow(lastPlace, shifts), screen) &&
    isOpen(last)
  ) {
    return last;
  }
  const isAlong = place.axis === (isVertical(dir) ? "y" : "x");
  const lane = laneOf(position, dir);
  const middle = (lane.start + lane.end) / 2;
  const order = isAlong
    ? dir === "down" || dir === "right"
      ? place.members
      : place.members.toReversed()
    : place.members
        .map((member) => {
          const span = along(rectNow(member, shifts), dir);
          const off = offLane(lane, span);
          return {
            member,
            // Overlap first, and whatever is nearest the middle of the lane among equals.
            score: off > 0 ? off : -shared(lane, span),
            tie: Math.max(0, span.start - middle, middle - span.end),
          };
        })
        .toSorted((a, b) => a.score - b.score || a.tie - b.tie)
        .map(({ member }) => member);
  for (const member of order) {
    const found = enter(member, dir, position);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

/**
 * The next place that way in the innermost row or column that has one. `isOut` if that is past the
 * end of a column with others beside it, or of a row with others above and below.
 */
function sibling(dir: Direction, position: Position): { stop: number | null; isOut: boolean } {
  let isOut = false;
  const axis = isVertical(dir) ? "y" : "x";
  const step = dir === "down" || dir === "right" ? 1 : -1;
  for (let place = position.at; place?.parent; place = place.parent) {
    const { parent } = place;
    if (parent.axis !== axis) {
      isOut ||= parent.axis !== null;
      continue;
    }
    for (let at = parent.members.indexOf(place) + step; ; at += step) {
      const beside = parent.members[at];
      if (!beside) {
        break;
      }
      // Items further along the same shelf count although they do not show.
      const found =
        beside.stop !== null && isOnward(beside, dir, position) && position.isOpen(beside.stop)
          ? beside.stop
          : enter(beside, dir, position);
      if (found !== null) {
        return { stop: found, isOut };
      }
    }
  }
  return { stop: null, isOut };
}

/** Every other stop that way, nearest first by the measure given. Null leaves one out. */
function* ranked(
  dir: Direction,
  position: Position,
  measure: (to: Span, distance: number) => number | null,
): Generator<number> {
  const { map, at, rect, shifts, screen } = position;
  const own = at && regionOf(at);
  const options: { stop: number; cost: number }[] = [];
  for (const leaf of map.leaves) {
    if (!leaf || leaf === at || leaf.stop === null || (!position.withFloating && floats(leaf))) {
      continue;
    }
    const to = rectNow(leaf, shifts);
    if (
      !isAhead(rect, to, dir) ||
      // Sideways never leads to another part of the page.
      (!isVertical(dir) && (to.bottom <= screen.top || to.top >= screen.bottom)) ||
      (regionOf(leaf) !== own && !isShown(leaf, position))
    ) {
      continue;
    }
    const cost = measure(along(to, dir), distanceTo(rect, to, dir));
    if (cost !== null) {
      options.push({ stop: leaf.stop, cost });
    }
  }
  for (const { stop } of options.toSorted((a, b) => a.cost - b.cost)) {
    if (position.isOpen(stop)) {
      yield stop;
    }
  }
}

const first = (found: Generator<number>): number | null => found.next().value ?? null;

function straightAhead(dir: Direction, position: Position): number | null {
  const lane = laneOf(position, dir);
  return first(
    ranked(dir, position, (to, distance) =>
      offLane(lane, to) > 0 ? null : distance - Math.min(1, shared(lane, to) / 1000),
    ),
  );
}

/** What lies that way at all, by the measure Android uses: straight counts for much more than near. */
export function anywhere(dir: Direction, position: Position): number | null {
  const lane = laneOf(position, dir);
  return first(ranked(dir, position, (to, distance) => distance + 2 * offLane(lane, to)));
}

/** Whether a repair between a page and what floats over it makes sense where the two are now. */
export function canLead(from: Rect, to: Rect, dir: Direction): boolean {
  const { left, top, right, bottom } = intersection(from, to);
  return isAhead(from, to, dir) || (left < right && top < bottom);
}

/** Where the check decided that a press should lead, unless the page has moved since. */
function repairOf(
  dir: Direction,
  { map, at, rect, shifts, withFloating, isAtEnd, isOpen }: Position,
) {
  const stop = at?.stop == null ? undefined : map.repairs.get(at.stop)?.[dir];
  const leaf = stop === undefined ? undefined : map.leaves[stop];
  if (stop === undefined || !at || !leaf || (!withFloating && !isAtEnd && floats(leaf))) {
    return null;
  }
  // What floats over a page is beside something else once that has scrolled.
  const still = rootOf(at) === rootOf(leaf) || canLead(rect, rectNow(leaf, shifts), dir);
  return still && isOpen(stop) ? stop : null;
}

/**
 * The stop a press leads to: the next one in the layout, unless something plainly nearer lies
 * straight ahead. Sideways that means in the same row, and null if the row has ended.
 */
export function next(dir: Direction, position: Position): number | null {
  const { map, rect, shifts } = position;
  const repaired = repairOf(dir, position);
  if (repaired !== null) {
    return repaired;
  }
  const boxOf = (stop: number): Rect | null => {
    const leaf = map.leaves[stop];
    return leaf ? rectNow(leaf, shifts) : null;
  };
  /** Whether one is over, or nearly, before the other begins. */
  const isBefore = (stop: number | null, other: Rect): boolean => {
    const box = stop === null ? null : boxOf(stop);
    if (!box) {
      return false;
    }
    const { near, far } = along(box, dir);
    return near + (far - near) * NEARER < along(other, dir).near;
  };
  const { stop, isOut } = sibling(dir, position);
  const box = stop === null ? null : boxOf(stop);
  const isInRow = isVertical(dir) || (box && shared(along(rect, dir), along(box, dir)) > 1);
  const ahead = straightAhead(dir, position);
  if (!box || !isInRow) {
    return ahead;
  }
  if (isBefore(ahead, box)) {
    return ahead;
  }
  // Below the end of a short column, what is left of the one beside it comes before what is under both.
  const aside = isOut && isVertical(dir) ? anywhere(dir, position) : null;
  return isBefore(aside, box) ? aside : stop;
}
