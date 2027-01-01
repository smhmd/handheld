import { describe, expect, test } from "vite-plus/test";

import { type Direction } from "../pad/buttons.ts";
import { type Rect } from "../shared/geometry.ts";
import { repair } from "./check.ts";
import { buildMap, type Group, type NavMap, type Region } from "./map.ts";
import { anywhere, diagonally, next, type Position, rectNow, type Shift } from "./move.ts";

type Boxes = Record<string, [left: number, top: number, width: number, height: number]>;
/** The page's own containers, by the names of what is in them. */
type Outline = (string | Outline | { region: Region; members: Outline })[];

const SCREEN: Rect = { left: 0, top: 0, right: 1300, bottom: 900 };

/** Walks a small page by name, the way the agent does: the lane is kept between moves. */
class Walker {
  readonly map: NavMap;
  private readonly names: string[];
  private readonly groups = new Map<string, Group[]>();
  private at = "";
  private lane: Rect = SCREEN;
  readonly closed = new Set<string>();
  readonly shifts = new Map<Region | null, Shift>();

  constructor(boxes: Boxes, outline: Outline = Object.keys(boxes)) {
    this.names = Object.keys(boxes);
    const group = (members: Outline, around: Group[], region?: Region): Group => {
      const made: Group = { members: [], ...(region ? { region } : {}) };
      const inside = [...around, made];
      made.members = members.map((member) => {
        if (typeof member === "string") {
          this.groups.set(member, inside);
          return this.names.indexOf(member);
        }
        return Array.isArray(member)
          ? group(member, inside)
          : group(member.members, inside, member.region);
      });
      return made;
    };
    this.map = buildMap(
      Object.values(boxes).map(([left, top, width, height]) => ({
        left,
        top,
        right: left + width,
        bottom: top + height,
      })),
      group(outline, []),
    );
  }

  private rect(): Rect {
    return rectNow(this.leaf(), this.shifts);
  }

  private leaf() {
    const leaf = this.map.leaves[this.names.indexOf(this.at)];
    if (!leaf) {
      throw new Error(`Nothing is called ${this.at}`);
    }
    return leaf;
  }

  private arrive(name: string): void {
    this.at = name;
    for (const group of this.groups.get(name) ?? []) {
      group.last = this.names.indexOf(name);
    }
  }

  /** `column`: where the user is travelling, if not anywhere along it. */
  from(name: string, column?: number): this {
    this.arrive(name);
    this.lane = this.rect();
    if (column !== undefined) {
      this.lane = { ...this.lane, left: column - 1, right: column + 1 };
    }
    return this;
  }

  /** Where each press leads. A bump leaves focus where it is. */
  press(...dirs: Direction[]): string[] {
    return dirs.map((dir) => {
      const position = this.position();
      const found = next(dir, position) ?? anywhere(dir, position);
      if (found === null) {
        return "bump";
      }
      this.arrive(this.names[found] ?? "");
      const { left, right } = this.lane;
      const isVertical = dir === "up" || dir === "down";
      this.lane = isVertical ? { ...this.rect(), left, right } : this.rect();
      return this.at;
    });
  }

  /** The same, but only within the row or the layout, before looking anywhere that way. */
  only(dir: Direction, options: Partial<Position> = {}): string | null {
    const found = next(dir, { ...this.position(), ...options });
    return found === null ? null : (this.names[found] ?? null);
  }

  aslant(vertical: "up" | "down", sideways: "left" | "right"): string | null {
    const found = diagonally(vertical, sideways, this.position());
    return found === null ? null : (this.names[found] ?? null);
  }

  private position(): Position {
    return {
      map: this.map,
      at: this.leaf(),
      rect: this.rect(),
      lane: this.lane,
      screen: SCREEN,
      shifts: this.shifts,
      isOpen: (stop) => !this.closed.has(this.names[stop] ?? ""),
      withFloating: true,
      isAtEnd: true,
    };
  }
}

const grid: Boxes = Object.fromEntries(
  [0, 1, 2].flatMap((row) =>
    [0, 1, 2].map((column) => [`${row}${column}`, [column * 220, 200 + row * 180, 200, 160]]),
  ),
);

describe("a grid", () => {
  test("each direction leads to the neighbour, and past the edge there is nothing", () => {
    expect(new Walker(grid).from("11").press("up")).toEqual(["01"]);
    expect(new Walker(grid).from("11").press("down")).toEqual(["21"]);
    expect(new Walker(grid).from("11").press("left", "left")).toEqual(["10", "bump"]);
    expect(new Walker(grid).from("11").press("right", "right")).toEqual(["12", "bump"]);
  });

  test("a banner does not lose the column", () => {
    const page = { banner: [0, 0, 640, 100], ...grid } satisfies Boxes;
    expect(new Walker(page).from("12").press("up", "up", "down")).toEqual(["02", "banner", "02"]);
  });

  test("the last row is not skipped where it has nothing in the column", () => {
    const { "21": _, "22": __, ...partial } = grid;
    const page = { ...partial, footer: [0, 760, 640, 40] } satisfies Boxes;
    expect(new Walker(page).from("12").press("down", "down")).toEqual(["20", "footer"]);
  });

  test("what cannot be landed on is passed over", () => {
    const walker = new Walker(grid).from("10");
    walker.closed.add("11");
    expect(walker.press("right")).toEqual(["12"]);
  });
});

describe("a sidebar and a feed", () => {
  const page: Boxes = {
    home: [0, 0, 150, 30],
    explore: [0, 40, 150, 30],
    settings: [0, 80, 150, 30],
    first: [200, 0, 600, 300],
    second: [200, 320, 600, 300],
    third: [200, 640, 600, 300],
  };
  const outline: Outline = [
    ["home", "explore", "settings"],
    ["first", "second", "third"],
  ];

  test("up and down stay in their column, right crosses", () => {
    expect(new Walker(page, outline).from("home").press("down", "down", "right", "down")).toEqual([
      "explore",
      "settings",
      "first",
      "second",
    ]);
  });

  test("coming back leads to where one was in it", () => {
    const walker = new Walker(page, outline).from("explore");
    expect(walker.press("right", "left")).toEqual(["first", "explore"]);
  });

  test("something beside that reaches a little lower is not below", () => {
    const low = { ...page, settings: [0, 290, 150, 30] } satisfies Boxes;
    expect(new Walker(low, outline).from("first").press("down")).toEqual(["second"]);
  });

  test("below the end of a short column comes the rest of the one beside it", () => {
    const longer = { ...page, footer: [0, 1000, 800, 40] } satisfies Boxes;
    const walker = new Walker(longer, [...outline, "footer"]).from("settings");
    expect(walker.press("down")).toEqual(["second"]);
  });
});

describe("a shelf in a feed", () => {
  const shelf: Region = { box: { left: 0, top: 200, right: 600, bottom: 300 }, scrolls: "x" };
  const page: Boxes = {
    above: [0, 100, 600, 80],
    a: [0, 200, 280, 100],
    b: [300, 200, 280, 100],
    c: [600, 200, 280, 100],
    below: [0, 320, 600, 80],
  };
  const outline: Outline = ["above", { region: shelf, members: ["a", "b", "c"] }, "below"];

  test("items it does not show yet are next in it, but are not landed on from outside", () => {
    expect(new Walker(page, outline).from("b").press("right")).toEqual(["c"]);
    const beside = { ...page, beside: [950, 200, 100, 100] } satisfies Boxes;
    expect(new Walker(beside, [...outline, "beside"]).from("beside").press("left")).toEqual(["b"]);
  });

  test("coming back leads to where one was in it, wherever it has scrolled", () => {
    const walker = new Walker(page, outline).from("b");
    walker.press("right");
    walker.shifts.set(shelf, { x: -300, y: 0 });
    expect(walker.press("down", "up")).toEqual(["below", "c"]);
  });
});

test("masonry goes down its columns, and across to what is level", () => {
  const page: Boxes = {
    a1: [0, 0, 200, 300],
    a2: [0, 320, 200, 100],
    a3: [0, 440, 200, 300],
    b1: [220, 0, 200, 150],
    b2: [220, 170, 200, 260],
    b3: [220, 450, 200, 290],
  };
  const walker = new Walker(page).from("a1");
  expect(walker.press("down", "right", "down", "left")).toEqual(["a2", "b2", "b3", "a3"]);
});

test("stories of two lines are walked line by line without missing one", () => {
  const page: Boxes = Object.fromEntries(
    [0, 1, 2].flatMap((i) => [
      [`title${i}`, [40, i * 50, 400, 20]],
      [`by${i}`, [60, i * 50 + 22, 50, 14]],
      [`comments${i}`, [130, i * 50 + 22, 80, 14]],
    ]),
  );
  const outline: Outline = [0, 1, 2].flatMap((i) => [[`title${i}`], [`by${i}`, `comments${i}`]]);
  const walker = new Walker(page, outline).from("comments0");
  expect(walker.press("down", "down", "left")).toEqual(["title1", "comments1", "by1"]);
});

describe("a map that is wrong", () => {
  test("something plainly nearer straight ahead wins", () => {
    // The page groups the two at the ends, and says nothing about the one between them.
    const page: Boxes = {
      top: [0, 0, 100, 30],
      between: [0, 60, 100, 30],
      bottom: [0, 400, 100, 30],
    };
    const walker = new Walker(page).from("top");
    const [top, between, bottom] = walker.map.leaves;
    const column = top?.parent;
    if (!column || !between || !bottom) {
      throw new Error("No column");
    }
    column.members = column.members.filter((member) => member !== between);
    between.parent = null;
    expect(walker.press("down")).toEqual(["between"]);
  });

  test("groups whose boxes run into each other are taken apart", () => {
    const page: Boxes = { a: [0, 0, 100, 30], b: [0, 100, 100, 30], c: [0, 50, 100, 30] };
    expect(new Walker(page, [["a", "b"], ["c"]]).from("a").press("down", "down")).toEqual([
      "c",
      "b",
    ]);
  });
});

describe("rows", () => {
  test("a control at the far end of the next row is not skipped", () => {
    const page: Boxes = {
      one: [0, 0, 60, 30],
      far: [700, 50, 60, 30],
      three: [0, 100, 60, 30],
    };
    expect(new Walker(page).from("one").press("down", "down")).toEqual(["far", "three"]);
  });

  test("the row comes before something nearer outside it, which comes after", () => {
    const page: Boxes = { source: [0, 100, 100, 40], row: [600, 100, 100, 40] };
    const both = { ...page, nearer: [110, 150, 100, 40] } satisfies Boxes;
    expect(new Walker(both).from("source").only("right")).toBe("row");
    const alone: Boxes = { source: [300, 400, 100, 40], sidebar: [0, 0, 150, 40] };
    expect(new Walker(alone).from("source").only("left")).toBeNull();
    expect(new Walker(alone).from("source").press("left")).toEqual(["sidebar"]);
  });

  test("links on one line of text are beside each other, not below", () => {
    const page: Boxes = {
      source: [0, 100, 60, 18],
      same: [80, 102, 60, 18],
      below: [200, 124, 60, 18],
    };
    expect(new Walker(page).from("source").press("down")).toEqual(["below"]);
  });

  test("sideways never leaves for another part of the page", () => {
    const page: Boxes = { card: [200, 300, 400, 120], header: [900, -400, 100, 40] };
    expect(new Walker(page).from("card").press("right")).toEqual(["bump"]);
  });
});

test("what floats over the page comes after the page, and is where it was once that scrolls", () => {
  const bar: Region = { box: { left: 0, top: 560, right: 400, bottom: 600 }, floats: true };
  const page: Boxes = {
    source: [0, 300, 400, 100],
    next: [0, 700, 400, 100],
    bar: [0, 560, 400, 40],
  };
  const outline: Outline = ["source", "next", { region: bar, members: ["bar"] }];
  const walker = new Walker(page, outline).from("source");
  expect(walker.only("down", { withFloating: false })).toBe("next");
  walker.shifts.set(null, { x: 0, y: -300 });
  walker.closed.add("next");
  expect(walker.press("down")).toEqual(["bar"]);
});

test("a stop that no press leads to is given one, on the way to where it led before", () => {
  // Up and down go past the thin strip that floats between the two, and nothing is beside it.
  const strip: Region = { box: { left: 0, top: 110, right: 400, bottom: 120 }, floats: true };
  const page: Boxes = {
    first: [0, 0, 400, 100],
    second: [0, 130, 400, 100],
    strip: [0, 110, 400, 10],
  };
  const outline: Outline = ["first", "second", { region: strip, members: ["strip"] }];
  const walker = new Walker(page, outline);
  const down = (name: string) => walker.from(name).only("down", { withFloating: false });
  expect(down("first")).toBe("second");
  expect(repair(walker.map, [0, 1, 2], SCREEN)).toBe(1);
  expect(down("first")).toBe("strip");
  expect(down("strip")).toBe("second");
  // While the page can still scroll, what floats over it is not below anything.
  expect(walker.from("first").only("down", { withFloating: false, isAtEnd: false })).toBe("second");
});

test("a panel over the page is what lies that way, even with nothing in it level", () => {
  const panel: Region = { box: { left: 14, top: 20, right: 695, bottom: 688 }, covers: true };
  const page: Boxes = {
    behind: [0, 330, 690, 60],
    under: [0, 700, 690, 60],
    icon: [724, 338, 60, 60],
    close: [638, 44, 32, 32],
    setup: [186, 287, 336, 28],
  };
  const outline: Outline = [
    ["behind", "under"],
    "icon",
    { region: panel, members: ["close", "setup"] },
  ];
  expect(new Walker(page, outline).from("icon").press("left", "down")).toEqual(["setup", "under"]);
  // A stop that is nearer than the panel, and level, comes first all the same.
  const nearer = { ...page, between: [700, 350, 20, 20] } satisfies Boxes;
  expect(new Walker(nearer, [...outline, "between"]).from("icon").press("left")).toEqual([
    "between",
  ]);
});

describe("a stick held between two directions", () => {
  const corners = [
    ["up", "left"],
    ["up", "right"],
    ["down", "left"],
    ["down", "right"],
  ] as const;
  const all = (walker: () => Walker) =>
    corners.map(([vertical, sideways]) => walker().aslant(vertical, sideways));

  test("in a grid, leads to the corners, and nowhere where there is none", () => {
    expect(all(() => new Walker(grid).from("11"))).toEqual(["00", "02", "20", "22"]);
    expect(all(() => new Walker(grid).from("00"))).toEqual([null, null, null, "11"]);
  });

  test("below something wide, leads to the next one over from what straight down leads to", () => {
    const page: Boxes = {
      video: [18, 4, 850, 486],
      reply: [25, 585, 70, 27],
      repost: [222, 585, 73, 27],
      like: [423, 585, 59, 27],
      bookmark: [624, 585, 58, 27],
      share: [822, 585, 26, 27],
    };
    const middle = () => new Walker(page).from("video", 443);
    expect(middle().press("down")).toEqual(["like"]);
    expect(middle().aslant("down", "left")).toBe("repost");
    expect(middle().aslant("down", "right")).toBe("bookmark");
    // Travelling along the left edge, straight down is the first. What is right is seen from the middle.
    const edge = () => new Walker(page).from("video", 40);
    expect(edge().press("down")).toEqual(["reply"]);
    expect(edge().aslant("down", "right")).toBe("bookmark");
  });

  test("where the next row begins on that side, leads to its first", () => {
    const page: Boxes = { a: [0, 0, 60, 30], far: [400, 50, 60, 30], further: [500, 50, 60, 30] };
    expect(new Walker(page).from("a").aslant("down", "right")).toBe("far");
  });

  test("does not take what straight down leads to for reaching out a little on that side", () => {
    const page: Boxes = {
      news: [380, 80, 90, 42],
      asia: [340, 122, 40, 32],
      europe: [420, 122, 57, 32],
      latin: [478, 122, 91, 32],
    };
    const from = () => new Walker(page).from("news");
    expect(from().press("down")).toEqual(["europe"]);
    expect(from().aslant("down", "right")).toBe("latin");
  });

  test("does not go past row after row for the one thing on that side", () => {
    const stories: Boxes = Object.fromEntries(
      [0, 1, 2, 3, 4, 5].map((i) => [`story${i}`, [0, i * 60, 600, 50]]),
    );
    const page = { ...stories, tag: [700, 300, 40, 20] } satisfies Boxes;
    expect(new Walker(page).from("story0").aslant("down", "right")).toBeNull();
    expect(new Walker(page).from("story4").aslant("down", "right")).toBe("tag");
  });

  test("goes over first where there is no next row, and then up or down", () => {
    const page: Boxes = { a: [0, 200, 200, 60], b: [300, 200, 200, 60], c: [300, 100, 200, 60] };
    // Straight up from the first leads to the third as well, for want of anything else.
    expect(new Walker(page, ["a", ["c", "b"]]).from("a").aslant("up", "right")).toBe("c");
  });

  test("never leads against either direction", () => {
    const list: Boxes = { a: [0, 0, 200, 40], b: [0, 60, 200, 40], c: [0, 120, 200, 40] };
    expect(all(() => new Walker(list).from("b"))).toEqual([null, null, null, null]);
    const page: Boxes = { ...list, higher: [260, 0, 200, 40] };
    expect(new Walker(page).from("b").aslant("down", "right")).toBeNull();
  });

  test("leads into a panel on that side from above and from below", () => {
    const panel: Region = { box: { left: 14, top: 20, right: 695, bottom: 688 }, covers: true };
    const page: Boxes = {
      above: [724, 278, 60, 60],
      icon: [724, 338, 60, 60],
      below: [724, 398, 60, 60],
      setup: [186, 287, 336, 28],
    };
    const outline: Outline = [["above", "icon", "below"], { region: panel, members: ["setup"] }];
    const from = () => new Walker(page, outline).from("icon");
    expect(from().aslant("up", "left")).toBe("setup");
    expect(from().aslant("down", "left")).toBe("setup");
  });
});
