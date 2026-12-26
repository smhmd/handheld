import { describe, expect, test } from "vite-plus/test";

import { rankCandidates, type Candidate, type Rect } from "./geometry.ts";

function box(item: string, left: number, top: number, width: number, height: number) {
  return { item, rect: { left, top, right: left + width, bottom: top + height } };
}

function best(
  source: Rect,
  dir: Parameters<typeof rankCandidates>[1],
  candidates: Candidate<string>[],
  options?: Parameters<typeof rankCandidates>[3],
) {
  return rankCandidates(source, dir, candidates, options)[0]?.item;
}

describe("moving through a grid", () => {
  const cells = [0, 1, 2].flatMap((row) =>
    [0, 1, 2].map((column) => box(`${row}${column}`, column * 220, row * 180, 200, 160)),
  );
  const middle = cells[4].rect;
  const others = cells.filter((cell) => cell.item !== "11");

  test("each direction lands on the neighbour", () => {
    expect(best(middle, "up", others)).toBe("01");
    expect(best(middle, "down", others)).toBe("21");
    expect(best(middle, "left", others)).toBe("10");
    expect(best(middle, "right", others)).toBe("12");
  });

  test("nothing past the edge", () => {
    expect(best(cells[2].rect, "right", cells)).toBeUndefined();
  });
});

test("staying in the row beats something nearer outside it", () => {
  const source = box("source", 0, 100, 100, 40).rect;
  const inRow = box("in row", 600, 100, 100, 40);
  const nearer = box("nearer", 110, 150, 100, 40);
  expect(best(source, "right", [nearer, inRow])).toBe("in row");
});

test("sideways leaves the row only when there is nothing in it", () => {
  const source = box("source", 300, 400, 100, 40).rect;
  const sidebar = box("sidebar", 0, 0, 150, 40);
  expect(best(source, "left", [sidebar])).toBe("sidebar");
  expect(best(source, "left", [sidebar, box("in row", 10, 410, 40, 20)])).toBe("in row");
});

test("a wide item does not lose the column", () => {
  const banner = box("banner", 0, 100, 900, 60).rect;
  const row = [box("left", 0, 200, 200, 100), box("right", 700, 200, 200, 100)];
  expect(best(banner, "down", row, { anchor: 800 })).toBe("right");
  expect(best(banner, "down", row, { anchor: 50 })).toBe("left");
});

test("the row right below a wide item is not skipped for something further in line", () => {
  const search = box("search", 0, 0, 1000, 40).rect;
  const near = box("near", 0, 50, 80, 30);
  const far = box("far", 460, 500, 80, 30);
  expect(best(search, "down", [far, near])).toBe("near");
});

test("links on one line of text are beside each other, not below", () => {
  const source = box("source", 0, 100, 60, 18).rect;
  const sameLine = box("same line", 80, 102, 60, 18);
  const nextLine = box("next line", 200, 124, 60, 18);
  expect(best(source, "down", [sameLine, nextLine])).toBe("next line");
});

test("a pinned bar is chosen only when the page has nothing further", () => {
  const source = box("source", 0, 300, 400, 100).rect;
  const bar = { ...box("bar", 0, 560, 400, 40), pinned: true };
  const next = box("next", 0, 700, 400, 100);
  expect(best(source, "down", [bar, next])).toBe("next");
  expect(best(source, "down", [bar])).toBe("bar");
  expect(best(source, "down", [bar, next], { sourcePinned: true })).toBe("bar");
});

describe("controls inside a focused card", () => {
  const card = box("card", 0, 0, 600, 200);
  const like = box("like", 20, 150, 60, 30);
  const next = box("next card", 0, 220, 600, 200);

  test("in a list, right goes in, down goes on and left comes back", () => {
    expect(best(card.rect, "right", [like, next])).toBe("like");
    expect(best(card.rect, "down", [like, next])).toBe("next card");
    expect(best(like.rect, "left", [card, next])).toBe("card");
  });

  test("in a grid, right goes to the next card and down goes in", () => {
    const beside = box("beside", 620, 0, 600, 200);
    expect(best(card.rect, "right", [like, next, beside])).toBe("beside");
    expect(best(card.rect, "down", [like, next, beside])).toBe("like");
  });
});

test("down goes to what is below, not to something beside that reaches a little lower", () => {
  const story = box("story", 272, 169, 651, 628);
  const next = box("next", 272, 818, 651, 580);
  const sidebar = box("sidebar", 16, 778, 254, 24);
  expect(best(story.rect, "down", [sidebar, next], { anchor: 276 })).toBe("next");
});

test("sideways moves ignore candidates vertically outside the viewport", () => {
  const view = { left: 0, top: 0, right: 1280, bottom: 720 };
  const card = box("card", 200, 300, 400, 120).rect;
  const offscreenHeader = box("signin", 900, -400, 100, 40);
  expect(best(card, "right", [offscreenHeader], { viewport: view })).toBeUndefined();
});
