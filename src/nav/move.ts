import { type Direction } from "../pad/buttons.ts";
import { area, center, intersection, type Rect } from "../shared/geometry.ts";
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
  const { region } = place;
  const { x, y } = region?.floats
    ? NO_SHIFT
    : (shifts.get(region?.covers ? (region.outer ?? null) : regionOf(place)) ?? NO_SHIFT);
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
  // A lane can be a single point, such as the middle of a video.
  if (end >= start) {
    return { ...own, start, end };
  }
  const edge = wanted.start >= own.end ? own.end : own.start;
  return { ...own, start: edge, end: edge };
}

/** How far a span lies outside the lane, 0 if any of it is in there. */
const offLane = (lane: Span, to: Span): number =>
  Math.max(0, to.start - lane.end, lane.start - to.end);

/** Something is hidden once this share of it lies behind a panel. */
const HIDDEN = 0.7;

/** Whether a panel laid over the page hides a place. */
export function isCovered(
  place: Place,
  { map, shifts }: Pick<Position, "map" | "shifts">,
): boolean {
  const root = rootOf(place);
  return map.roots.some((panel) => {
    if (!panel.region?.covers || panel === root) {
      return false;
    }
    const rect = rectNow(place, shifts);
    return area(intersection(rect, rectNow(panel, shifts))) > area(rect) * HIDDEN;
  });
}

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
 * one ends, and without this, holding a direction would go round in circles. Of two that lie over
 * each other, such as a link that wraps and its neighbour, only the layout knows which comes next.
 */
export function isOnward(from: Rect, to: Rect, dir: Direction): boolean {
  const { left, top, right, bottom } = intersection(from, to);
  return isAhead(from, to, dir) || (left < right && top < bottom);
}

/** The stop to land on when coming into a place from outside. */
function enter(place: Place, dir: Direction, position: Position): number | null {
  const { shifts, isOpen, screen, map, rect } = position;
  if (place.stop !== null) {
    return !isCovered(place, position) &&
      isOnward(rect, rectNow(place, shifts), dir) &&
      isShown(place, position) &&
      isOpen(place.stop)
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
    isOnward(rect, rectNow(lastPlace, shifts), dir) &&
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
        beside.stop !== null &&
        !isCovered(beside, position) &&
        isOnward(position.rect, rectNow(beside, position.shifts), dir) &&
        position.isOpen(beside.stop)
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
      (regionOf(leaf) !== own && !isShown(leaf, position)) ||
      isCovered(leaf, position)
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

/**
 * The stop to land on in a panel that lies straight ahead, nearer than any stop that does. The panel
 * is what people see there, even with nothing in it level with where they are.
 */
function panelAhead(dir: Direction, position: Position, nearest: Rect | null): number | null {
  const { map, at, rect, shifts, screen, withFloating } = position;
  const lane = laneOf(position, dir);
  const own = at && rootOf(at);
  const ahead = map.roots
    .filter(({ region }) => region?.covers || (region?.isPanel && withFloating))
    .map((panel) => ({ panel, box: rectNow(panel, shifts) }))
    .filter(
      ({ panel, box }) =>
        panel !== own &&
        isAhead(rect, box, dir) &&
        offLane(lane, along(box, dir)) === 0 &&
        area(intersection(box, screen)) > 0 &&
        (!nearest || distanceTo(rect, box, dir) < distanceTo(rect, nearest, dir)),
    )
    .toSorted((a, b) => distanceTo(rect, a.box, dir) - distanceTo(rect, b.box, dir));
  for (const { panel } of ahead) {
    const found = enter(panel, dir, position);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

/** What lies that way at all, by the measure Android uses: straight counts for much more than near. */
export function anywhere(dir: Direction, position: Position): number | null {
  const lane = laneOf(position, dir);
  return first(ranked(dir, position, (to, distance) => distance + 2 * offLane(lane, to)));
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
  const still = rootOf(at) === rootOf(leaf) || isOnward(rect, rectNow(leaf, shifts), dir);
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
  // What sticks out from under a panel begins behind it, so the panel comes first.
  const [nearest = null] = [ahead === null ? null : boxOf(ahead), isInRow ? box : null]
    .filter((other) => other !== null)
    .toSorted((a, b) => distanceTo(rect, a, dir) - distanceTo(rect, b, dir));
  const panel = panelAhead(dir, position, nearest);
  if (panel !== null) {
    return panel;
  }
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

/** A row is not walked further than this to reach the side a diagonal is meant for. */
const MOST_OVER = 12;

/** Whether a place reaches well past another that way, or has its middle there. */
function isFurther(from: Rect, to: Rect, dir: Direction): boolean {
  const [a, b] = [along(from, dir), along(to, dir)];
  return b.near + b.far > a.near + a.far + 2 || b.far > a.far + (a.far - a.near);
}

/** Whether a place is to one side as seen from the middle of another, rather than straight on. */
function isAside(from: Rect, to: Rect, dir: Direction): boolean {
  const [a, b] = [along(from, dir), along(to, dir)];
  return b.near > (a.near + a.far) / 2;
}

/**
 * Where a stick held between two directions leads: in the next row, the next one over on that side.
 * Nobody aims along a line. From something wide, a line down and to the left still ends below its
 * middle, when what people mean is the button to the left of that. Null if that side has nothing.
 *
 * `inPage` is for going up and down, which has rules of its own about what floats over a page.
 */
export function diagonally(
  vertical: Direction,
  sideways: Direction,
  position: Position,
  inPage: Position = position,
): number | null {
  const { map, rect, shifts } = position;
  const from = (stop: number, dir: Direction): number | null => {
    const at = map.leaves[stop];
    const box = at && rectNow(at, shifts);
    return box
      ? next(dir, { ...(isVertical(dir) ? inPage : position), at, rect: box, lane: box })
      : null;
  };
  const isMeant = (stop: number | null): stop is number => {
    const leaf = stop === null ? undefined : map.leaves[stop];
    const box = leaf && rectNow(leaf, shifts);
    return box !== undefined && isFurther(rect, box, vertical) && isAside(rect, box, sideways);
  };

  // The next row, and along it to that side. Where it begins over there, its first is the one.
  const below = next(vertical, inPage);
  const row = below === null ? undefined : map.leaves[below];
  const rowBox = row && rectNow(row, shifts);
  if (isMeant(below) && rowBox && along(rowBox, sideways).near >= along(rect, sideways).far - 4) {
    return below;
  }
  let over = below;
  for (let count = 0; over !== null && count < MOST_OVER; count += 1) {
    over = from(over, sideways);
    if (isMeant(over)) {
      return over;
    }
  }

  // Or the next one over, and from there to the next row.
  const beside = next(sideways, position);
  const corner = beside === null ? null : from(beside, vertical);
  if (isMeant(corner)) {
    return corner;
  }

  // A panel is meant as a whole, wherever in it the one thing to land on is.
  const panel = beside === null ? undefined : map.leaves[beside] && rootOf(map.leaves[beside]);
  if (
    panel &&
    (panel.region?.covers || panel.region?.isPanel) &&
    along(rectNow(panel, shifts), vertical).far > along(rect, vertical).far
  ) {
    return beside;
  }

  // Or anything over there, but not past more than one row that has nothing there.
  return inCorner(
    vertical,
    sideways,
    inPage,
    rowBox && distanceTo(rect, rowBox, vertical) + 2 * (rowBox.bottom - rowBox.top),
  );
}

/** Anything on that side further up or down, the nearest first, as far as `reach`. */
export function inCorner(
  vertical: Direction,
  sideways: Direction,
  position: Position,
  reach = Infinity,
): number | null {
  const { rect } = position;
  const own = along(rect, vertical);
  const isLeft = sideways === "left";
  const middle = (own.start + own.end) / 2;
  return first(
    ranked(vertical, position, ({ start, end }, distance) => {
      const isThere = isLeft ? end < middle : start > middle;
      const gap = Math.max(0, isLeft ? own.start - end : start - own.end);
      return isThere && distance <= reach ? Math.hypot(distance, gap) : null;
    }),
  );
}
