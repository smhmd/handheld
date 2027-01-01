import { type Direction } from "../pad/buttons.ts";
import { area, center, intersection, type Rect } from "../shared/geometry.ts";
import { isSurface, type NavMap, type Place, type Region } from "./map.ts";

export interface Shift {
  x: number;
  y: number;
}

/** Where someone is on the map, and what is known about the page at this moment. */
export interface Position {
  map: NavMap;
  /** The place focus is on. Null for something that is on no map, which then goes by its box. */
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
}

/** Boxes that follow one another may overlap by this much. */
const OVERLAP = 4;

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

function move({ left, top, right, bottom }: Rect, { x, y }: Shift = { x: 0, y: 0 }): Rect {
  return { left: left + x, top: top + y, right: right + x, bottom: bottom + y };
}

/** Where a place is now. */
export function rectNow({ rect, region }: Place, shifts: Position["shifts"]): Rect {
  return move(rect, shifts.get(region));
}

/** Where something laid over the page is now. */
function boxNow({ box, floats, outer = null }: Region, shifts: Position["shifts"]): Rect {
  return floats ? box : move(box, shifts.get(outer));
}

export const floats = ({ surface }: Place): boolean => surface?.floats === true;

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
  return map.surfaces.some((surface) => {
    if (!surface.covers || surface === place.surface) {
      return false;
    }
    const rect = rectNow(place, shifts);
    return area(intersection(rect, boxNow(surface, shifts))) > area(rect) * HIDDEN;
  });
}

/** Whether what scrolls around a place shows it. */
function isShown(place: Place, shifts: Position["shifts"]): boolean {
  const { x, y } = center(rectNow(place, shifts));
  let outer: Region | null = null;
  let isInside = true;
  for (const { region } of place.around) {
    if (!region) {
      continue;
    }
    const isOver = isSurface(region);
    // What is further out does not hide what lies over it.
    isInside ||= isOver;
    if (region.scrolls) {
      const box = isOver ? boxNow(region, shifts) : move(region.box, shifts.get(outer));
      isInside &&= x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    }
    outer = region;
  }
  return isInside;
}

/** Something that lies the way of a press. */
interface Option {
  place: Place;
  span: Span;
  /** How far on it begins, and how far outside the lane it is. */
  distance: number;
  off: number;
}

/** Everything that lies that way, the nearest first. */
function ahead(dir: Direction, position: Position): Option[] {
  const { map, at, rect, shifts, screen } = position;
  const lane = laneOf(position, dir);
  return map.places
    .flatMap((place): Option[] => {
      if (place === at || (!position.withFloating && floats(place))) {
        return [];
      }
      const to = rectNow(place, shifts);
      if (
        !isAhead(rect, to, dir) ||
        // Sideways never leads to another part of the page.
        (!isVertical(dir) && (to.bottom <= screen.top || to.top >= screen.bottom)) ||
        // Items further along the shelf someone is in count although they do not show.
        ((!at || place.region !== at.region) && !isShown(place, shifts)) ||
        isCovered(place, position)
      ) {
        return [];
      }
      const span = along(to, dir);
      return [{ place, span, distance: distanceTo(rect, to, dir), off: offLane(lane, span) }];
    })
    .toSorted((a, b) => a.distance - b.distance);
}

/** The first of some that can be landed on. */
const firstOpen = (options: readonly Option[], { isOpen }: Position): number | null =>
  options.find(({ place }) => isOpen(place.stop))?.place.stop ?? null;

/**
 * The next row with something in the way, and what in it is nearest the line of travel. Going up and
 * down, nothing is passed that lies under what someone is on, if not under that line, and no row of
 * the list they are in, even with its one button at the far end.
 */
function inNextRow(dir: Direction, position: Position, options: readonly Option[]): number | null {
  const own = along(position.rect, dir);
  const lane = laneOf(position, dir);
  const list = position.at?.list ?? null;
  const isInTheWay = ({ off, span, place }: Option): boolean =>
    off === 0 ||
    (isVertical(dir) &&
      (shared(own, span) > 1 ||
        (list !== null && place.list === list && span.near >= own.far - OVERLAP)));
  let left = options.filter(isInTheWay);
  for (let [first] = left; first; [first] = left) {
    const end = Math.max(first.span.near, first.span.far - OVERLAP);
    const row = left.filter(({ span }) => span.near <= end);
    const found = firstOpen(
      row.toSorted(
        (a, b) =>
          a.off - b.off || a.distance - b.distance || shared(lane, b.span) - shared(lane, a.span),
      ),
      position,
    );
    if (found !== null) {
      return found;
    }
    left = left.filter((option) => !row.includes(option));
  }
  return null;
}

/** What lies that way at all, by the measure Android uses: straight counts for much more than near. */
function nearest(position: Position, options: readonly Option[]): number | null {
  const cost = ({ distance, off }: Option): number => distance + 2 * off;
  return firstOpen(
    options.toSorted((a, b) => cost(a) - cost(b)),
    position,
  );
}

export function anywhere(dir: Direction, position: Position): number | null {
  return nearest(position, ahead(dir, position));
}

/**
 * The stop to land on in a panel that lies that way, nearer than any stop that does. The panel is
 * what people see there, even with nothing in it level with where they are.
 */
function inPanelAhead(
  dir: Direction,
  position: Position,
  options: readonly Option[],
  found: number | null,
): number | null {
  const { map, at, rect, shifts, screen, withFloating } = position;
  const lane = laneOf(position, dir);
  const before = options.find(({ place }) => place.stop === found)?.distance ?? Infinity;
  const panels = map.surfaces
    .filter(
      (surface) => surface !== at?.surface && (surface.covers || (surface.isPanel && withFloating)),
    )
    .map((surface) => ({ surface, box: boxNow(surface, shifts) }))
    .filter(
      ({ box }) =>
        isAhead(rect, box, dir) &&
        offLane(lane, along(box, dir)) === 0 &&
        area(intersection(box, screen)) > 0 &&
        distanceTo(rect, box, dir) < before,
    )
    .toSorted((a, b) => distanceTo(rect, a.box, dir) - distanceTo(rect, b.box, dir));
  for (const { surface } of panels) {
    const inside = options.filter(({ place }) => place.surface === surface);
    const entered = inNextRow(dir, position, inside) ?? nearest(position, inside);
    if (entered !== null) {
      return entered;
    }
  }
  return null;
}

/** The stop a press leads to, straight on. Null if there is none, however much lies to the side. */
export function next(dir: Direction, given: Position): number | null {
  let position = given;
  let options = ahead(dir, position);
  const surface = position.at?.surface;
  if (surface && (surface.covers || surface.isPanel)) {
    // What lies over the page is a page of its own, until it ends that way.
    const inside = options.filter(({ place }) => place.surface === surface);
    const own = inNextRow(dir, position, inside) ?? nearest(position, inside);
    if (own !== null) {
      return own;
    }
    // What comes after it is past its edge, not beside the last thing in it.
    position = { ...position, rect: boxNow(surface, position.shifts) };
    options = ahead(dir, position);
  }
  const found = inNextRow(dir, position, options);
  return inPanelAhead(dir, position, options, found) ?? found;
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
    const at = map.places[stop];
    const box = at && rectNow(at, shifts);
    return box
      ? next(dir, { ...(isVertical(dir) ? inPage : position), at, rect: box, lane: box })
      : null;
  };
  const isMeant = (stop: number | null): stop is number => {
    const leaf = stop === null ? undefined : map.places[stop];
    const box = leaf && rectNow(leaf, shifts);
    return box !== undefined && isFurther(rect, box, vertical) && isAside(rect, box, sideways);
  };

  // The next row, and along it to that side. Where it begins over there, its first is the one.
  const below = next(vertical, inPage);
  const row = below === null ? undefined : map.places[below];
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
  const panel = beside === null ? null : map.places[beside]?.surface;
  if (
    panel &&
    (panel.covers || panel.isPanel) &&
    along(boxNow(panel, shifts), vertical).far > along(rect, vertical).far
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
  const own = along(position.rect, vertical);
  const isLeft = sideways === "left";
  const middle = (own.start + own.end) / 2;
  const cost = ({ span: { start, end }, distance }: Option): number =>
    Math.hypot(distance, Math.max(0, isLeft ? own.start - end : start - own.end));
  return firstOpen(
    ahead(vertical, position)
      .filter(
        ({ span: { start, end }, distance }) =>
          distance <= reach && (isLeft ? end < middle : start > middle),
      )
      .toSorted((a, b) => cost(a) - cost(b)),
    position,
  );
}
