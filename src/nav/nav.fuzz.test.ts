import { expect, test } from "vite-plus/test";

import { random } from "../../e2e/random.ts";
import { type Direction } from "../pad/buttons.ts";
import { type Rect } from "../shared/geometry.ts";
import { repair } from "./check.ts";
import { buildMap, type Group, type NavMap } from "./map.ts";
import { anywhere, floats, isOnward, next, type Position } from "./move.ts";

const DIRECTIONS: Direction[] = ["up", "down", "left", "right"];
const SCREEN: Rect = { left: 0, top: 0, right: 1300, bottom: 900 };

/** Boxes on a jittered grid with gaps, the way real layouts are irregular. */
function jittered(next_: () => number): { rects: Rect[]; outline: Group } {
  const rects: Rect[] = [];
  const members: Group[] = [];
  for (let row = 0; row < 6; row += 1) {
    const group: Group = { members: [] };
    for (let column = 0; column < 5; column += 1) {
      if (next_() < 0.25) {
        continue;
      }
      const left = column * 220 + next_() * 60;
      const top = row * 130 + next_() * 30;
      group.members.push(rects.length);
      rects.push({ left, top, right: left + 40 + next_() * 110, bottom: top + 16 + next_() * 80 });
    }
    members.push(group);
  }
  // Half of them say nothing about their rows, as when everything is placed by hand.
  const outline =
    next_() < 0.5 ? { members } : { members: members.flatMap((group) => group.members) };
  return { rects, outline };
}

/** Rows and columns within each other, some overlapping, with a bar or a sidebar that stays. */
function nested(next_: () => number): { rects: Rect[]; outline: Group } {
  const rects: Rect[] = [];
  const fill = (box: Rect, depth: number): Group => {
    const group: Group = { members: [] };
    const count = 1 + Math.floor(next_() * 4);
    const isRow = next_() < 0.5;
    const size = (isRow ? box.right - box.left : box.bottom - box.top) / count;
    for (let index = 0; index < count; index += 1) {
      const from = (isRow ? box.left : box.top) + size * index;
      const part = isRow
        ? { ...box, left: from, right: from + size * (0.5 + next_() * 0.6) }
        : { ...box, top: from, bottom: from + size * (0.5 + next_() * 0.6) };
      if (depth > 0 && next_() < 0.7) {
        group.members.push(fill(part, depth - 1));
      } else {
        group.members.push(rects.length);
        rects.push(part);
      }
    }
    if (next_() < 0.15) {
      group.region = next_() < 0.5 ? { box, floats: true } : { box, scrolls: "y" };
    }
    return group;
  };
  return { outline: fill({ left: 0, top: 0, right: 1200, bottom: 900 }, 3), rects };
}

/** Everything a map leads to from its first stop, or to it. */
function spread(map: NavMap, isBack: boolean): Set<number> {
  const edges: [number, number][] = [];
  for (const at of map.leaves) {
    const position: Position = {
      map,
      at,
      rect: at.rect,
      lane: at.rect,
      screen: SCREEN,
      shifts: new Map(),
      isOpen: () => true,
      withFloating: true,
      isAtEnd: true,
    };
    for (const dir of DIRECTIONS) {
      const inPage = { ...position, withFloating: floats(at) };
      const to =
        (dir === "up" || dir === "down" ? (next(dir, inPage) ?? anywhere(dir, inPage)) : null) ??
        next(dir, position) ??
        anywhere(dir, position);
      if (to !== null && at.stop !== null) {
        edges.push(isBack ? [to, at.stop] : [at.stop, to]);
      }
    }
  }
  const seen = new Set([0]);
  for (const at of seen) {
    for (const [from, to] of edges) {
      if (from === at) {
        seen.add(to);
      }
    }
  }
  return seen;
}

for (const [name, layout] of Object.entries({ jittered, nested })) {
  test(`everything in any ${name} layout can be reached and left again`, () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const { rects, outline } = layout(random(seed));
      const map = buildMap(rects, outline);
      const all = rects.map((_, index) => index);
      repair(map, all, SCREEN);
      expect(spread(map, false).size, `seed ${seed}, reached`).toBe(rects.length);
      expect(spread(map, true).size, `seed ${seed}, left`).toBe(rects.length);
    }
  });
}

for (const [name, layout] of Object.entries({ jittered, nested })) {
  test(`holding a direction in any ${name} layout goes on that way, never round in circles`, () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const { rects, outline } = layout(random(seed));
      const map = buildMap(rects, outline);
      for (const at of map.leaves) {
        for (const dir of DIRECTIONS) {
          const found = next(dir, {
            map,
            at,
            rect: at.rect,
            lane: at.rect,
            screen: SCREEN,
            shifts: new Map(),
            isOpen: () => true,
            withFloating: true,
            isAtEnd: true,
          });
          const to = found === null ? null : map.leaves[found];
          expect(!to || isOnward(at.rect, to.rect, dir), `seed ${seed}, ${dir}`).toBe(true);
        }
      }
    }
  });
}
