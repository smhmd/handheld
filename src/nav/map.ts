import { type Direction } from "../pad/buttons.ts";
import { type Rect } from "../shared/geometry.ts";

/**
 * How a page is laid out: a tree of rows and columns with the stops as its leaves. Built from what
 * the page's own containers say and corrected by what the eye sees. No DOM in here.
 */

/** Something the page holds together, such as a list or a sidebar. Numbers are stops. */
export interface Group {
  members: (Group | number)[];
  /** Set where the members scroll, or stay put, on their own. */
  region?: Region;
  /** The stop focus was last on in here. */
  last?: number;
}

/** A part of the page that moves by itself: a shelf, a panel, a header that stays. */
export interface Region {
  /** What shows of it. */
  box: Rect;
  scrolls?: "x" | "y";
  /** Laid over the page rather than being a part of its flow. */
  floats?: boolean;
  /** Laid over the page, moving along with it: what it hides is not there to go to. */
  covers?: boolean;
  /** A panel that stays on screen while the page scrolls behind it. What it hides may come out. */
  isPanel?: boolean;
  /** For what covers: the region it moves with. */
  outer?: Region | null;
}

export interface Place {
  /** The way its members follow one another: "x" for a row, "y" for a column. */
  axis: "x" | "y" | null;
  members: Place[];
  rect: Rect;
  parent: Place | null;
  /** The stop this stands for, if it is one. */
  stop: number | null;
  /** Where this is one: its members are somewhere else once it has scrolled. */
  region?: Region;
  group?: Group;
}

export interface NavMap {
  /** The flow of the page first, then whatever floats over it. */
  roots: Place[];
  /** The leaf of each stop. */
  leaves: Place[];
  /** Presses that lead somewhere other than the layout says, so that everything can be reached. */
  repairs: Map<number, Partial<Record<Direction, number>>>;
}

/** Boxes in a row or a column may touch, and even overlap a little. */
const OVERLAP = 4;
/** Two tops this close are one row. */
const SAME_TOP = 8;
/** Columns have some air between them. Words in a text happen to line up as well. */
const COLUMN_GAP = 12;
const GRID_SHARE = 0.5;

export function unite(rects: readonly Rect[]): Rect {
  const all = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const { left, top, right, bottom } of rects) {
    all.left = Math.min(all.left, left);
    all.top = Math.min(all.top, top);
    all.right = Math.max(all.right, right);
    all.bottom = Math.max(all.bottom, bottom);
  }
  return all;
}

function join(axis: Place["axis"], members: Place[]): Place {
  const place: Place = {
    axis,
    members,
    rect: unite(members.map(({ rect }) => rect)),
    parent: null,
    stop: null,
  };
  for (const member of members) {
    member.parent = place;
  }
  return place;
}

export function buildMap(rects: readonly Rect[], outline: Group): NavMap {
  const roots: Place[] = [];
  const leaves: Place[] = [];
  const place = (member: Group | number): Place | null => {
    if (typeof member === "number") {
      const rect = rects[member];
      const leaf: Place | null = rect
        ? { axis: null, members: [], rect, parent: null, stop: member }
        : null;
      if (leaf) {
        leaves[member] = leaf;
      }
      return leaf;
    }
    const members = member.members.map(place).filter((part) => part !== null);
    if (members.length === 0) {
      return null;
    }
    const arranged = arrange(members);
    const { region } = member;
    if (!region) {
      arranged.group ??= member;
      return arranged;
    }
    const frame: Place = {
      axis: null,
      members: [arranged],
      rect: region.box,
      parent: null,
      stop: null,
      region,
      group: member,
    };
    arranged.parent = frame;
    if (region.floats || region.covers) {
      roots.push(frame);
      return null;
    }
    return frame;
  };
  const flow = place(outline);
  return { roots: flow ? [flow, ...roots] : roots, leaves, repairs: new Map() };
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > OVERLAP &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > OVERLAP
  );
}

/** Takes apart what the page groups but the eye does not: groups whose boxes run into others. */
function untangle(members: readonly Place[]): Place[] {
  let parts = [...members];
  for (;;) {
    const tangled = new Set<Place>();
    for (const [at, a] of parts.entries()) {
      for (const b of parts.slice(at + 1)) {
        if (overlaps(a.rect, b.rect)) {
          for (const place of [a, b]) {
            if (place.members.length > 0 && !place.region) {
              tangled.add(place);
            }
          }
        }
      }
    }
    if (tangled.size === 0) {
      return parts;
    }
    parts = parts.flatMap((part) => (tangled.has(part) ? part.members : [part]));
  }
}

/** Splits places wherever a straight line fits between them. */
function cut(places: readonly Place[], axis: "x" | "y", least = -OVERLAP): Place[][] {
  const [low, high] = axis === "x" ? (["left", "right"] as const) : (["top", "bottom"] as const);
  const parts: Place[][] = [];
  let end = -Infinity;
  for (const place of places.toSorted((a, b) => a.rect[low] - b.rect[low])) {
    const { rect } = place;
    // Something thin must not vanish into the overlap that is allowed.
    const slack = Math.max(least, -(rect[high] - rect[low]) / 4);
    const part = parts.at(-1);
    if (part && rect[low] - end < slack) {
      part.push(place);
    } else {
      parts.push([place]);
    }
    end = Math.max(end, rect[high]);
  }
  return parts;
}

/** Whether most places start level with one in another column, as cells in a table do. */
function isGrid(columns: readonly Place[][]): boolean {
  const tops = columns.map((column) => column.map(({ rect }) => rect.top));
  let level = 0;
  let count = 0;
  for (const [at, column] of tops.entries()) {
    for (const top of column) {
      count += 1;
      level += tops.some(
        (other, index) => index !== at && other.some((peer) => Math.abs(peer - top) <= SAME_TOP),
      )
        ? 1
        : 0;
    }
  }
  return level >= count * GRID_SHARE;
}

/** Rows by eye, for places no straight line gets between. */
function rowsOf(places: readonly Place[]): Place[][] {
  const rows: { members: Place[]; rect: Rect }[] = [];
  for (const place of places.toSorted((a, b) => a.rect.top - b.rect.top)) {
    const { rect } = place;
    const row = rows.at(-1);
    const shared = row ? Math.min(row.rect.bottom, rect.bottom) - rect.top : 0;
    const lower = row ? Math.min(row.rect.bottom - row.rect.top, rect.bottom - rect.top) : 0;
    if (row && shared > lower / 2) {
      row.members.push(place);
    } else {
      rows.push({ members: [place], rect });
    }
  }
  return rows.map(({ members }) => members);
}

function arrange(members: readonly Place[]): Place {
  const parts = untangle(members);
  const [only] = parts;
  if (only && parts.length === 1) {
    return only;
  }
  const columns = cut(parts, "x", COLUMN_GAP);
  const rows = cut(parts, "y");
  // With nothing beside anything, it is one list, however its items are aligned.
  const isList = rows.length === parts.length;
  if (columns.length > 1 && !isList && (rows.length === 1 || !isGrid(columns))) {
    return join("x", columns.map(arrange));
  }
  if (rows.length > 1) {
    return join("y", rows.map(arrange));
  }
  const close = cut(parts, "x");
  if (close.length > 1) {
    return join("x", close.map(arrange));
  }
  const byEye = rowsOf(parts);
  if (byEye.length > 1) {
    return join("y", byEye.map(arrange));
  }
  return join(
    "x",
    parts.toSorted((a, b) => a.rect.left - b.rect.left),
  );
}
