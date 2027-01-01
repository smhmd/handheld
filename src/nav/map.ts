import { type Rect } from "../shared/geometry.ts";

/** What a press can lead to on a page: boxes, and what each of them is in. No DOM in here. */

/** Something the page holds together, such as a list or a sidebar. Numbers are stops. */
export interface Group {
  members: (Group | number)[];
  /** Set where the members scroll, or stay put, on their own. */
  region?: Region;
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
  stop: number;
  rect: Rect;
  /** The containers around it, the outermost first. */
  around: readonly Group[];
  /** The innermost of those that moves by itself. Null is the page. */
  region: Region | null;
  /** What it lies on: the page, or something laid over it. */
  surface: Region | null;
  /** The innermost container with more than one line of stops: what it is an item of. */
  list: Group | null;
}

export interface NavMap {
  /** The place of each stop. */
  places: Place[];
  /** Everything laid over the page. */
  surfaces: Region[];
}

export const isSurface = ({ floats, covers }: Region): boolean =>
  floats === true || covers === true;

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

/** Whether everything in a container is on one line. */
function isOneLine(rects: readonly Rect[]): boolean {
  return Math.max(...rects.map(({ top }) => top)) < Math.min(...rects.map(({ bottom }) => bottom));
}

export function buildMap(rects: readonly Rect[], outline: Group): NavMap {
  const places: Place[] = [];
  const surfaces = new Set<Region>();
  /** Answers with the stops inside, once all of them have a place. */
  const visit = (group: Group, outer: Pick<Place, "around" | "region" | "surface">): Place[] => {
    const region = group.region ?? outer.region;
    const surface = group.region && isSurface(group.region) ? group.region : outer.surface;
    const inner = { around: [...outer.around, group], region, surface };
    const inside = group.members.flatMap((member): Place[] => {
      if (typeof member !== "number") {
        return visit(member, inner);
      }
      const rect = rects[member];
      if (!rect) {
        return [];
      }
      if (surface) {
        surfaces.add(surface);
      }
      return [(places[member] = { ...inner, stop: member, rect, list: null })];
    });
    if (!isOneLine(inside.map(({ rect }) => rect))) {
      for (const place of inside) {
        place.list ??= group;
      }
    }
    return inside;
  };
  visit(outline, { around: [], region: null, surface: null });
  return { places, surfaces: [...surfaces] };
}
