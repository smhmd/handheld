import { expect, test } from "vite-plus/test";

import { random } from "../../e2e/random.ts";
import { type Direction } from "../pad/buttons.ts";
import { center, type Rect } from "../shared/geometry.ts";
import { buildMap, type Group, type NavMap } from "./map.ts";
import { anywhere, diagonally, isAhead, next, type Position } from "./move.ts";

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

/** A bar, sidebars, and between them grids, lists of stories, rows of buttons and banners. */
function ordinary(chance: () => number): { rects: Rect[]; outline: Group } {
  const rects: Rect[] = [];
  const upTo = (most: number): number => Math.floor(chance() * most);
  const box = (left: number, top: number, width: number, height: number): number =>
    rects.push({ left, top, right: left + width, bottom: top + height }) - 1;
  const row = (from: number, to: number, top: number, height: number, most = 99): Group => {
    const members: number[] = [];
    for (let left = from; left < to - 60 && members.length < most;) {
      const width = Math.min(30 + chance() * 120, to - left);
      members.push(box(left, top + chance() * 6, width, height));
      left += width + 8 + chance() * 110;
    }
    return { members };
  };
  const column = (left: number, width: number, height: number): Group => {
    let top = 90 + chance() * 40;
    return {
      members: Array.from({ length: 3 + upTo(8) }, () => {
        const stop = box(left, top, width * (0.4 + chance() * 0.6), height);
        top += height + 4 + chance() * 20;
        return stop;
      }),
    };
  };
  const bar = row(chance() * 60, 1280, 10, 24 + chance() * 16);
  const start = chance() < 0.6 ? 180 + chance() * 60 : 10;
  const end = chance() < 0.4 ? 1030 : 1270;
  const body: Group = { members: start > 10 ? [column(10, start - 30, 28)] : [] };
  const main: Group = { members: [] };
  for (let top = 90; top < 1200; top += 16 + chance() * 50) {
    const kind = upTo(4);
    if (kind === 0) {
      const columns = 2 + upTo(4);
      const width = (end - start) / columns;
      const height = 90 + chance() * 120;
      const count = columns + upTo(columns * 2);
      main.members.push({
        members: Array.from({ length: count }, (_, at) =>
          box(
            start + (at % columns) * width,
            top + Math.floor(at / columns) * (height + 20),
            width - 16,
            height * (0.8 + chance() * 0.2),
          ),
        ),
      });
      top += Math.ceil(count / columns) * (height + 20);
    } else if (kind === 1) {
      const stories: Group = { members: [] };
      for (let count = 2 + upTo(5); count > 0; count -= 1) {
        const title = box(start + 10, top, (end - start) * (0.3 + chance() * 0.6), 24);
        stories.members.push({
          members: [title, row(start + 10 + chance() * 40, end, top + 30, 18, upTo(4))],
        });
        top += 66;
      }
      main.members.push(stories);
    } else if (kind === 2) {
      main.members.push(row(chance() < 0.3 ? (start + end) / 2 : start, end, top, 32));
      top += 38;
    } else {
      const height = 60 + chance() * 240;
      main.members.push(box(start, top, (end - start) * (0.5 + chance() * 0.5), height));
      top += height;
    }
  }
  body.members.push(main);
  if (end < 1200) {
    body.members.push(column(end + 20, 220, 40));
  }
  return { rects, outline: { members: [bar, body] } };
}

/** Everything there is a way to from the first stop, or from which there is one to it. */
function spread(map: NavMap, isBack: boolean): number {
  const ways = map.places.map((at): number[] =>
    DIRECTIONS.flatMap((dir) => {
      // All of it can be scrolled to.
      const position = { ...standing(map, at, 0.5), lane: at.rect };
      const found = next(dir, position) ?? anywhere(dir, position);
      return found === null ? [] : [found];
    }),
  );
  const back = map.places.map((): number[] => []);
  for (const [from, to] of ways.entries()) {
    for (const stop of to) {
      back[stop]?.push(from);
    }
  }
  const seen = new Set([0]);
  for (const at of seen) {
    for (const to of (isBack ? back : ways)[at] ?? []) {
      seen.add(to);
    }
  }
  return seen.size;
}

for (const [name, layout] of Object.entries({ jittered, ordinary })) {
  test(`everything on any ${name} page can be reached and left again`, () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const { rects, outline } = layout(random(seed));
      const map = buildMap(rects, outline);
      expect(spread(map, false), `seed ${seed}, reached`).toBe(rects.length);
      expect(spread(map, true), `seed ${seed}, left`).toBe(rects.length);
    }
  });
}

for (const [name, layout] of Object.entries({ jittered, nested })) {
  test(`holding a direction in any ${name} layout goes on that way, never round in circles`, () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const { rects, outline } = layout(random(seed));
      const map = buildMap(rects, outline);
      for (const at of map.places) {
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
          });
          const to = found === null ? null : map.places[found];
          expect(!to || isAhead(at.rect, to.rect, dir), `seed ${seed}, ${dir}`).toBe(true);
        }
      }
    }
  });
}

/** Rows of things of any width with any gaps, now and then a single wide one, as most pages are. */
function rows(chance: () => number): { rects: Rect[]; outline: Group; rows: number[][] } {
  const rects: Rect[] = [];
  const made: number[][] = [];
  let top = 0;
  for (let row = 0; row < 7; row += 1) {
    const members: number[] = [];
    const isWide = chance() < 0.3;
    const height = 16 + chance() * (isWide ? 400 : 60);
    let left = chance() * 200;
    while (left < 1150 && members.length < (isWide ? 1 : 9)) {
      const width = isWide ? 500 + chance() * 600 : 20 + chance() * 180;
      members.push(rects.length);
      // Things in a row are seldom level to the pixel.
      const from = top + chance() * 5;
      rects.push({ left, top: from, right: left + width, bottom: from + height });
      left += width + 14 + chance() * 160;
    }
    made.push(members);
    top += height + 5 + 14 + chance() * 80;
  }
  const isGrouped = chance() < 0.5;
  const outline = isGrouped ? { members: made.map((members) => ({ members })) } : undefined;
  return { rects, outline: outline ?? { members: made.flat() }, rows: made };
}

/** Somewhere on a page, travelling along any line through what has focus: even a single point. */
function standing(map: NavMap, at: NavMap["places"][number], share: number): Position {
  const x = at.rect.left + (at.rect.right - at.rect.left) * share;
  return {
    map,
    at,
    rect: at.rect,
    lane: { ...at.rect, left: x, right: x },
    screen: { ...SCREEN, bottom: 4000 },
    shifts: new Map(),
    isOpen: () => true,
    withFloating: true,
  };
}

test("on any page of rows, down is what lies below the line of travel, and between two directions the next one over", () => {
  let diagonals = 0;
  for (let seed = 1; seed <= 400; seed += 1) {
    const chance = random(seed);
    const { rects, outline, rows: made } = rows(chance);
    const map = buildMap(rects, outline);
    for (const [index, row] of made.entries()) {
      for (const [dir, other] of [
        ["down", made[index + 1]],
        ["up", made[index - 1]],
      ] as const) {
        for (const stop of other ? row : []) {
          const at = map.places[stop];
          if (!at || !other) {
            continue;
          }
          const position = standing(map, at, chance());
          const x = position.lane.left;
          const away = (i: number): number => {
            const box = rects[i];
            return box ? Math.max(0, box.left - x, x - box.right) : Infinity;
          };
          const nearest = other.toSorted((a, b) => away(a) - away(b))[0];
          const where = `seed ${seed}, ${dir} from ${stop}`;
          // With nothing below the line of travel, more than one answer is fair.
          const straight = next(dir, position);
          if (nearest === undefined || away(nearest) > 0) {
            continue;
          }
          expect(straight, where).toBe(nearest);

          const middle = (at.rect.left + at.rect.right) / 2;
          for (const sideways of ["left", "right"] as const) {
            const by = sideways === "left" ? -1 : 1;
            const over = other[other.indexOf(nearest) + by];
            const box = over === undefined ? undefined : rects[over];
            // Only what is on that side as seen from where focus is.
            if (box && (by < 0 ? box.right < middle : box.left > middle)) {
              diagonals += 1;
              const below = rects[nearest];
              const isPast =
                below !== undefined &&
                (by < 0 ? below.right <= at.rect.left + 4 : below.left >= at.rect.right - 4);
              // Where what is straight on is past the edge already, it is the next one over.
              expect(diagonally(dir, sideways, position), `${where}, ${sideways}`).toBe(
                isPast ? nearest : over,
              );
            }
          }
        }
      }
    }
  }
  expect(diagonals).toBeGreaterThan(5000);
});

for (const [name, layout] of Object.entries({ jittered, nested })) {
  test(`between two directions, no ${name} layout leads against either`, () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const chance = random(seed);
      const { rects, outline } = layout(chance);
      const map = buildMap(rects, outline);
      for (const at of map.places) {
        for (const vertical of ["up", "down"] as const) {
          for (const sideways of ["left", "right"] as const) {
            const found = diagonally(vertical, sideways, standing(map, at, chance()));
            const to = found === null ? undefined : rects[found];
            if (to) {
              // By its middle or its far edge: a tall sidebar is further up and further down.
              const [from, there] = [center(at.rect), center(to)];
              const isThatWay =
                vertical === "down"
                  ? there.y > from.y || to.bottom > at.rect.bottom
                  : there.y < from.y || to.top < at.rect.top;
              const isWrongSide =
                sideways === "left" ? to.left >= at.rect.right : to.right <= at.rect.left;
              expect(isThatWay && !isWrongSide, `seed ${seed}, ${vertical} ${sideways}`).toBe(true);
            }
          }
        }
      }
    }
  });
}

test("from any button beside a panel over the page, that way leads into the panel", () => {
  let presses = 0;
  for (let seed = 1; seed <= 600; seed += 1) {
    const chance = random(seed);
    const isLeft = chance() < 0.5;
    const rects: Rect[] = [];
    const add = (left: number, top: number, width: number, height: number): number =>
      rects.push({ left, top, right: left + width, bottom: top + height }) - 1;
    const width = 220 + chance() * 560;
    const top = chance() * 300;
    const height = 120 + chance() * 560;
    const size = 24 + chance() * 50;
    // The panel in the middle, and a bar of buttons on one side of it.
    const box: Rect = { left: 260, top, right: 260 + width, bottom: top + height };
    const edge = isLeft ? box.right + 4 + chance() * 30 : box.left - size - 4 - chance() * 30;
    const buttons = Array.from({ length: 8 }, (_, i) =>
      add(edge, 20 + i * (size + 12), size, size),
    );
    // The page behind it, which shows on the far side.
    const behind = Array.from({ length: 9 }, (_, i) =>
      add(isLeft ? 20 : 300, i * 90, isLeft ? 400 : 860, 60),
    );
    const inside = Array.from({ length: 1 + Math.floor(chance() * 5) }, () =>
      add(
        box.left + chance() * (width - 90),
        box.top + chance() * (height - 30),
        30 + chance() * 50,
        20,
      ),
    );
    const map = buildMap(rects, {
      members: [
        { members: behind },
        { members: buttons },
        { members: inside, region: { box, covers: true } },
      ],
    });
    for (const button of buttons) {
      const at = map.places[button];
      // Only where the panel really is that way.
      if (!at || at.rect.bottom <= box.top + 1 || at.rect.top >= box.bottom - 1) {
        continue;
      }
      presses += 1;
      const found = next(isLeft ? "left" : "right", { ...standing(map, at, 0.5), lane: at.rect });
      expect(inside, `seed ${seed}, from ${button}`).toContain(found);
    }
  }
  expect(presses).toBeGreaterThan(2000);
});
