import { type Direction } from "../pad/buttons.ts";
import { type Rect } from "../shared/geometry.ts";
import { type NavMap } from "./map.ts";
import {
  anywhere,
  distanceTo,
  floats,
  isAhead,
  isOnward,
  isVertical,
  next,
  type Position,
  rootOf,
} from "./move.ts";

const DIRECTIONS: readonly Direction[] = ["down", "up", "right", "left"];

type Exits = Partial<Record<Direction, number>>;

/** Where every press leads from a stop, as if the page had no more to scroll. */
function exitsOf(map: NavMap, stop: number, screen: Rect): Exits {
  const at = map.leaves[stop];
  const exits: Exits = {};
  if (!at) {
    return exits;
  }
  const position: Position = {
    map,
    at,
    rect: at.rect,
    lane: at.rect,
    screen,
    shifts: new Map(),
    isOpen: () => true,
    withFloating: floats(at),
    isAtEnd: true,
  };
  for (const dir of DIRECTIONS) {
    const all = { ...position, withFloating: true };
    const found = isVertical(dir)
      ? (next(dir, position) ?? anywhere(dir, position) ?? next(dir, all) ?? anywhere(dir, all))
      : (next(dir, all) ?? anywhere(dir, all));
    if (found !== null) {
      exits[dir] = found;
    }
  }
  return exits;
}

function walk(from: number, edges: ReadonlyMap<number, Iterable<number>>): Set<number> {
  const seen = new Set([from]);
  for (const at of seen) {
    for (const to of edges.get(at) ?? []) {
      seen.add(to);
    }
  }
  return seen;
}

/** What can be reached from a stop, and what it can be reached from. */
function connected(from: number, exits: ReadonlyMap<number, Exits>) {
  const back = new Map<number, number[]>();
  for (const [stop, ways] of exits) {
    for (const to of Object.values(ways)) {
      const known = back.get(to);
      if (known) {
        known.push(stop);
      } else {
        back.set(to, [stop]);
      }
    }
  }
  const forth = new Map([...exits].map(([stop, ways]) => [stop, Object.values(ways)]));
  return { reached: walk(from, forth), returning: walk(from, back) };
}

/** What it costs to lead from one box to another. A press that did nothing before is the best to use. */
function strain(from: Rect, to: Rect, dir: Direction, taken: boolean): number {
  const off = isVertical(dir)
    ? Math.max(0, to.left - from.right, from.left - to.right)
    : Math.max(0, to.top - from.bottom, from.top - to.bottom);
  return (
    13 * distanceTo(from, to, dir) ** 2 +
    off ** 2 +
    (taken ? 1e6 : 0) +
    (isAhead(from, to, dir) ? 0 : 1e9)
  );
}

/**
 * Makes sure that every stop can be reached and left again, and answers how many presses had to be
 * redirected for that. Each is a flaw in the map.
 */
export function repair(map: NavMap, stops: readonly number[], screen: Rect): number {
  const [start] = stops;
  if (start === undefined) {
    return 0;
  }
  const exits = new Map(stops.map((stop) => [stop, exitsOf(map, stop, screen)]));
  const boxOf = (stop: number): Rect | undefined => map.leaves[stop]?.rect;
  const lead = (from: number, dir: Direction, to: number): void => {
    map.repairs.set(from, { ...map.repairs.get(from), [dir]: to });
    exits.set(from, { ...exits.get(from), [dir]: to });
  };
  const isAllowed = (from: number, dir: Direction, to: number): boolean => {
    const [a, b] = [map.leaves[from], map.leaves[to]];
    return (
      a !== undefined &&
      b !== undefined &&
      (rootOf(a) === rootOf(b) || isOnward(a.rect, b.rect, dir))
    );
  };
  /** The least strained way from one set of stops to another. */
  const bridge = (from: Iterable<number>, to: readonly number[]) => {
    let best: { from: number; dir: Direction; to: number; cost: number } | null = null;
    for (const a of from) {
      for (const b of to) {
        const [box, other] = [boxOf(a), boxOf(b)];
        for (const dir of box && other ? DIRECTIONS : []) {
          const instead = exits.get(a)?.[dir];
          const cost =
            box && other && isAllowed(a, dir, b)
              ? strain(box, other, dir, instead !== undefined) +
                // Where that press used to lead might then be lost, and need a repair of its own.
                (instead === undefined || isAllowed(b, dir, instead) ? 0 : 1e12)
              : Infinity;
          if (cost < (best?.cost ?? Infinity)) {
            best = { from: a, dir, to: b, cost };
          }
        }
      }
    }
    return best;
  };
  let count = 0;
  while (count < stops.length * 2) {
    const { reached, returning } = connected(start, exits);
    const lost = stops.filter((stop) => !reached.has(stop));
    const stuck = stops.filter((stop) => reached.has(stop) && !returning.has(stop));
    if (lost.length === 0 && stuck.length === 0) {
      break;
    }
    const way = lost.length > 0 ? bridge(reached, lost) : bridge(stuck, [...returning]);
    if (!way) {
      break;
    }
    const instead = exits.get(way.from)?.[way.dir];
    lead(way.from, way.dir, way.to);
    // On the way to where that press used to lead, so that nothing is lost.
    if (lost.length > 0 && instead !== undefined && isAllowed(way.to, way.dir, instead)) {
      lead(way.to, way.dir, instead);
    }
    count += 1;
  }
  return count;
}
