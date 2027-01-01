import { expect, test } from "vite-plus/test";

import { random } from "../../e2e/random.ts";
import { type Direction } from "../pad/buttons.ts";
import { center, type Rect } from "../shared/geometry.ts";
import { type Holder, type Layout, layOut, type Leaf, place } from "./layout.ts";
import { anywhere, diagonally, next, onTop, type Position } from "./move.ts";

const DIRECTIONS: Direction[] = ["up", "down", "left", "right"];
/** As tall as all of it, which scrolling makes so. */
const SCREEN: Rect = { left: 0, top: 0, right: 1300, bottom: 4000 };

/** Boxes on a jittered grid with gaps, the way real layouts are irregular. */
function jittered(next_: () => number): { rects: Rect[]; outline: Holder } {
  const rects: Rect[] = [];
  const members: Holder[] = [];
  for (let row = 0; row < 6; row += 1) {
    const group: Holder = { members: [] };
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

const THIN = 12;

/** Rows and columns within each other, some overlapping, with a bar or a sidebar that stays. */
function nested(next_: () => number): { rects: Rect[]; outline: Holder } {
  const rects: Rect[] = [];
  const fill = (box: Rect, depth: number): Holder => {
    const group: Holder = { members: [] };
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
        // Nobody makes a link too thin to hit.
        if (part.right - part.left >= THIN && part.bottom - part.top >= THIN) {
          group.members.push(rects.length);
          rects.push(part);
        }
      }
    }
    if (next_() < 0.15) {
      if (next_() < 0.5) {
        group.stays = true;
      } else {
        group.scrolls = "y";
        group.box = () => box;
      }
    }
    return group;
  };
  return { outline: fill({ left: 0, top: 0, right: 1200, bottom: 900 }, 3), rects };
}

/** A bar, sidebars, and between them grids, lists of stories, rows of buttons and banners. */
function ordinary(chance: () => number): { rects: Rect[]; outline: Holder } {
  const rects: Rect[] = [];
  const upTo = (most: number): number => Math.floor(chance() * most);
  const box = (left: number, top: number, width: number, height: number): number =>
    rects.push({ left, top, right: left + width, bottom: top + height }) - 1;
  const row = (from: number, to: number, top: number, height: number, most = 99): Holder => {
    const members: number[] = [];
    for (let left = from; left < to - 60 && members.length < most;) {
      const width = Math.min(30 + chance() * 120, to - left);
      members.push(box(left, top + chance() * 6, width, height));
      left += width + 8 + chance() * 110;
    }
    return { members };
  };
  const column = (left: number, width: number, height: number): Holder => {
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
  const body: Holder = { members: start > 10 ? [column(10, start - 30, 28)] : [] };
  const main: Holder = { members: [] };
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
      const stories: Holder = { members: [] };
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

function drawn(rects: readonly Rect[], outline: Holder): Layout {
  const layout = layOut(outline);
  place(layout, (stop) => rects[stop] ?? SCREEN);
  return layout;
}

/** Somewhere on a page that has no more to scroll. */
function standingOn(layout: Layout, at: Leaf): Position {
  return {
    layout,
    at,
    rect: at.rect,
    lane: at.rect,
    screen: SCREEN,
    isOpen: () => true,
    withFloating: true,
  };
}

/** Where a press leads, on the page as it is. */
function pressed(layout: Layout, at: Leaf, dir: Direction): number | null {
  const position = standingOn(layout, at);
  const found = next(dir, position) ?? anywhere(dir, position);
  return found ?? (dir === "left" || dir === "right" ? onTop(position) : null);
}

/** Where every press leads from every stop. */
function waysOn(layout: Layout): Record<Direction, number | null>[] {
  return layout.leaves.map((at) => ({
    up: pressed(layout, at, "up"),
    down: pressed(layout, at, "down"),
    left: pressed(layout, at, "left"),
    right: pressed(layout, at, "right"),
  }));
}

/** How many stops there is a way to from the first. */
function spread(edges: readonly (number | null)[][]): number {
  const seen = new Set([0]);
  for (const at of seen) {
    for (const to of edges[at] ?? []) {
      if (to !== null) {
        seen.add(to);
      }
    }
  }
  return seen.size;
}

for (const [name, make] of Object.entries({ jittered, ordinary, nested })) {
  test(`everything in any ${name} layout can be reached and left again, and holding a direction ends`, () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const { rects, outline } = make(random(seed));
      const ways = waysOn(drawn(rects, outline));
      const back = rects.map((): number[] => []);
      for (const [from, leads] of ways.entries()) {
        for (const to of Object.values(leads)) {
          back[to ?? -1]?.push(from);
        }
      }
      expect(spread(ways.map((leads) => Object.values(leads))), `seed ${seed}, reached`).toBe(
        rects.length,
      );
      expect(spread(back), `seed ${seed}, left`).toBe(rects.length);
      for (const start of ways.keys()) {
        for (const dir of DIRECTIONS) {
          let at: number | null = start;
          let steps = 0;
          while (at !== null && steps <= rects.length) {
            at = ways[at]?.[dir] ?? null;
            steps += 1;
          }
          expect(at, `seed ${seed}, ${dir} from ${start}`).toBeNull();
        }
      }
    }
  });
}

/** Rows of things of any width with any gaps, now and then a single wide one, as most pages are. */
function rows(chance: () => number): { rects: Rect[]; outline: Holder; rows: number[][] } {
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
function standing(layout: Layout, at: Leaf, share: number): Position {
  const x = at.rect.left + (at.rect.right - at.rect.left) * share;
  return {
    layout,
    at,
    rect: at.rect,
    lane: { ...at.rect, left: x, right: x },
    screen: SCREEN,
    isOpen: () => true,
    withFloating: true,
  };
}

test("on any page of rows, down is what lies below the line of travel, and between two directions the next one over", () => {
  let diagonals = 0;
  for (let seed = 1; seed <= 400; seed += 1) {
    const chance = random(seed);
    const { rects, outline, rows: made } = rows(chance);
    const layout = drawn(rects, outline);
    for (const [index, row] of made.entries()) {
      for (const [dir, other] of [
        ["down", made[index + 1]],
        ["up", made[index - 1]],
      ] as const) {
        for (const stop of other ? row : []) {
          const at = layout.leaves[stop];
          if (!at || !other) {
            continue;
          }
          const position = standing(layout, at, chance());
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

for (const [name, make] of Object.entries({ jittered, nested })) {
  test(`between two directions, no ${name} layout leads against either`, () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const chance = random(seed);
      const { rects, outline } = make(chance);
      const layout = drawn(rects, outline);
      for (const at of layout.leaves) {
        for (const vertical of ["up", "down"] as const) {
          for (const sideways of ["left", "right"] as const) {
            const found = diagonally(vertical, sideways, standing(layout, at, chance()));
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
    const layout = drawn(rects, {
      members: [
        { members: behind },
        { members: buttons },
        { members: inside, isPanel: true, box: () => box },
      ],
    });
    for (const button of buttons) {
      const at = layout.leaves[button];
      // Only where the panel really is that way.
      if (!at || at.rect.bottom <= box.top + 1 || at.rect.top >= box.bottom - 1) {
        continue;
      }
      presses += 1;
      const beside = { ...standing(layout, at, 0.5), lane: at.rect };
      const found = next(isLeft ? "left" : "right", beside);
      expect(inside, `seed ${seed}, from ${button}`).toContain(found);
    }
  }
  expect(presses).toBeGreaterThan(2000);
});
