import { type Direction } from "../pad/buttons.ts";
import { area, center, contains, intersection, type Rect } from "../shared/geometry.ts";
import { holds, type Layout, type Leaf, listOf, type Part, rootOf } from "./layout.ts";

/** Where someone is, and what is known about the page at this moment. */
export interface Position {
  layout: Layout;
  /** The stop focus is on. Null for something that is none, which then goes by its box. */
  at: Leaf | null;
  rect: Rect;
  /** Where the user is travelling: a column for going up and down, a row for sideways. */
  lane: Rect;
  screen: Rect;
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

const ACROSS: Record<Direction, readonly Direction[]> = {
  up: ["left", "right"],
  down: ["left", "right"],
  left: ["up", "down"],
  right: ["up", "down"],
};

/**
 * The same for two that lie over each other, such as a link that wraps and the next one, or a
 * picture and the button on it. There the middle tells. It moves on with every move of either kind,
 * so holding a direction cannot go round in circles.
 */
function isOnward(from: Rect, to: Rect, dir: Direction): boolean {
  const [a, b] = [along(from, dir), along(to, dir)];
  return (
    isTangled(from, to) &&
    !contains(to, from) &&
    b.near + b.far > a.near + a.far + 2 &&
    // What is plainly below is not to the left as well because a corner sticks out.
    !ACROSS[dir].some((other) => isAhead(from, to, other))
  );
}

/** How far on something is, 0 if it already begins beside the source. */
export function distanceTo(from: Rect, to: Rect, dir: Direction): number {
  return Math.max(0, along(to, dir).near - along(from, dir).far);
}

/** Whether boxes run into each other, so that what holds them says nothing about their order. */
function isTangled(a: Rect, b: Rect): boolean {
  const { left, top, right, bottom } = intersection(a, b);
  return right - left > OVERLAP && bottom - top > OVERLAP;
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

const isPanel = (part: Part): boolean => part.holder?.isPanel === true;

/** What stays on screen while the page scrolls. */
const floats = (part: Part): boolean => part.holder?.stays === true;

/** Something is hidden once this share of it lies behind a panel. */
const HIDDEN = 0.7;

function isCovered(leaf: Part, panels: readonly Part[]): boolean {
  return panels.some(
    (panel) =>
      !holds(panel, leaf) && area(intersection(leaf.rect, panel.rect)) > area(leaf.rect) * HIDDEN,
  );
}

/** Whether what scrolls a stop shows it now. Further along the shelf someone is in counts as well. */
function isShown(leaf: Part, at: Part | null): boolean {
  for (let around = leaf.parent; around; around = around.parent) {
    if (around.holder?.scrolls && !holds(around, at)) {
      const { x, y } = center(leaf.rect);
      const { left, right, top, bottom } = around.rect;
      if (x < left || x > right || y < top || y > bottom) {
        return false;
      }
    }
  }
  return true;
}

/** Something that lies the way of a press. */
interface Option {
  leaf: Leaf;
  span: Span;
  /** How far on it begins, and how far outside the lane it is. */
  distance: number;
  off: number;
}

/** Everything that lies that way, the nearest first. */
function ahead(dir: Direction, position: Position): Option[] {
  const { layout, at, rect, screen } = position;
  const lane = laneOf(position, dir);
  const panels = layout.roots.filter(isPanel);
  const own = at && rootOf(at);
  return layout.leaves
    .flatMap((leaf): Option[] => {
      const { rect: to } = leaf;
      const root = rootOf(leaf);
      if (
        leaf === at ||
        (!position.withFloating && floats(root)) ||
        !(isAhead(rect, to, dir) || (own === root && isOnward(rect, to, dir))) ||
        // Sideways never leads to another part of the page.
        (!isVertical(dir) && (to.bottom <= screen.top || to.top >= screen.bottom)) ||
        !isShown(leaf, at) ||
        isCovered(leaf, panels)
      ) {
        return [];
      }
      const span = along(to, dir);
      return [{ leaf, span, distance: distanceTo(rect, to, dir), off: offLane(lane, span) }];
    })
    .toSorted((a, b) => a.distance - b.distance);
}

/** The first of some that can be landed on. */
const firstOpen = (options: readonly Option[], { isOpen }: Position): number | null =>
  options.find(({ leaf }) => isOpen(leaf.stop))?.leaf.stop ?? null;

/**
 * The next row with something in the way, and what in it is nearest the line of travel. Going up and
 * down, nothing is passed that lies under what someone is on, if not under that line, and no row of
 * the list they are in, even with its one button at the far end.
 */
function inNextRow(dir: Direction, position: Position, options: readonly Option[]): number | null {
  const own = along(position.rect, dir);
  const lane = laneOf(position, dir);
  const list = position.at && listOf(position.at);
  const isInTheWay = ({ off, span, leaf }: Option): boolean =>
    off === 0 ||
    (isVertical(dir) &&
      (shared(own, span) > 1 ||
        (list !== null && listOf(leaf) === list && span.near >= own.far - OVERLAP)));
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
  const { layout, at, rect, screen, withFloating } = position;
  const lane = laneOf(position, dir);
  const own = at && rootOf(at);
  const before = options.find(({ leaf }) => leaf.stop === found)?.distance ?? Infinity;
  const panels = layout.roots
    .filter((root) => root !== own && isPanel(root) && (withFloating || !floats(root)))
    .filter(
      (panel) =>
        isAhead(rect, panel.rect, dir) &&
        offLane(lane, along(panel.rect, dir)) === 0 &&
        area(intersection(panel.rect, screen)) > 0 &&
        distanceTo(rect, panel.rect, dir) < before,
    )
    .toSorted((a, b) => distanceTo(rect, a.rect, dir) - distanceTo(rect, b.rect, dir));
  for (const panel of panels) {
    const inside = options.filter(({ leaf }) => holds(panel, leaf));
    const entered = inNextRow(dir, position, inside) ?? nearest(position, inside);
    if (entered !== null) {
      return entered;
    }
  }
  return null;
}

/** Where someone was before in a column beside this one, or in a shelf above or below, if level. */
function kept(
  dir: Direction,
  { layout, at, rect, screen, isOpen }: Position,
  options: readonly Option[],
  found: number | null,
): number | null {
  const leaf = found === null ? undefined : layout.leaves[found];
  let around: Part | null = null;
  for (let part = leaf?.parent ?? null; part && !holds(part, at); part = part.parent) {
    if (!isVertical(dir) || part.holder?.scrolls === "x") {
      around = part;
    }
  }
  const last = around?.last;
  const isThere = options.some(
    (option) =>
      option.leaf === last &&
      option.off === 0 &&
      // Never past something in the same row.
      leaf !== undefined &&
      option.span.near < along(leaf.rect, dir).far - OVERLAP &&
      isAhead(rect, option.leaf.rect, dir) &&
      area(intersection(option.leaf.rect, screen)) > area(option.leaf.rect) / 2 &&
      isOpen(option.leaf.stop),
  );
  return last && isThere ? last.stop : found;
}

/** The stop a press leads to, straight on. Null if there is none, however much lies to the side. */
export function next(dir: Direction, given: Position): number | null {
  let position = given;
  let options = ahead(dir, position);
  const own = position.at && rootOf(position.at);
  if (own && isPanel(own)) {
    // What lies over the page is a page of its own, until it ends that way.
    const inside = options.filter(({ leaf }) => holds(own, leaf));
    const found = inNextRow(dir, position, inside) ?? nearest(position, inside);
    if (found !== null) {
      return found;
    }
    // What comes after it is past its edge, not beside the last thing in it.
    position = { ...position, rect: own.rect };
    options = ahead(dir, position);
  }
  const found = inNextRow(dir, position, options);
  return inPanelAhead(dir, position, options, found) ?? kept(dir, position, options, found);
}

/**
 * What lies on top of the source, such as what the page put into a box that is a stop too. No press
 * leads from there back to what is around it, so this cannot go round in circles either.
 */
export function onTop({ layout, at, rect, isOpen }: Position): number | null {
  return (
    layout.leaves
      .filter((leaf) => leaf !== at && contains(rect, leaf.rect) && !contains(leaf.rect, rect))
      .toSorted((a, b) => a.rect.top - b.rect.top)
      .find((leaf) => isShown(leaf, at) && isOpen(leaf.stop))?.stop ?? null
  );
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
  const { layout, rect } = position;
  const from = (stop: number, dir: Direction): number | null => {
    const at = layout.leaves[stop];
    const box = at?.rect;
    return box
      ? next(dir, { ...(isVertical(dir) ? inPage : position), at, rect: box, lane: box })
      : null;
  };
  const isMeant = (stop: number | null): stop is number => {
    const box = (stop === null ? undefined : layout.leaves[stop])?.rect;
    return box !== undefined && isFurther(rect, box, vertical) && isAside(rect, box, sideways);
  };

  // The next row, and along it to that side. Where it begins over there, its first is the one.
  const below = next(vertical, inPage);
  const rowBox = (below === null ? undefined : layout.leaves[below])?.rect;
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
  const side = beside === null ? undefined : layout.leaves[beside];
  const panel = side && rootOf(side);
  if (panel && isPanel(panel) && along(panel.rect, vertical).far > along(rect, vertical).far) {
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
