import { describe, expect, test } from "vite-plus/test";

import { BUTTONS, type Button } from "./buttons.ts";
import { applyDeadzone, PadReader, type PadState } from "./reader.ts";

const options = { deadzone: 0.15, swapConfirm: false };

function pad(down: Button[] = [], axes = [0, 0, 0, 0], index = 0): PadState {
  const buttons = BUTTONS.map((name) => {
    const pressed = down.includes(name);
    return { pressed, touched: pressed, value: pressed ? 1 : 0 };
  });
  return { id: "test", index, connected: true, axes, buttons };
}

/** A reader on a page that has been open long enough for presses to be new. */
function settled(): PadReader {
  const reader = new PadReader();
  reader.read([pad()], 1000, options);
  return reader;
}

describe("presses", () => {
  test("a press is reported once, then its release", () => {
    const reader = settled();
    expect(reader.read([pad(["a"])], 1010, options)?.pressed).toEqual(["a"]);
    expect(reader.read([pad(["a"])], 1020, options)?.pressed).toEqual([]);
    expect(reader.read([pad()], 1030, options)?.released).toEqual(["a"]);
  });

  test("the press that reveals the pad on a settled page counts", () => {
    const reader = new PadReader();
    expect(reader.read([null], 1000, options)).toBeNull();
    expect(reader.read([pad(["a"])], 5000, options)?.pressed).toEqual(["a"]);
  });

  test("what is down at the first reading is left over, however late a slow page reads", () => {
    const reader = new PadReader();
    expect(reader.read([pad(["a"])], 5000, options)?.pressed).toEqual([]);
    expect(reader.read([pad()], 5010, options)?.released).toEqual([]);
    expect(reader.read([pad(["a"])], 5020, options)?.pressed).toEqual(["a"]);
  });

  test("a button held across a page change is ignored until pressed again", () => {
    const reader = new PadReader();
    expect(reader.read([pad(["rb"])], 50, options)?.pressed).toEqual([]);
    expect(reader.read([pad(["rb"])], 900, options)?.pressed).toEqual([]);
    expect(reader.read([pad()], 910, options)?.released).toEqual([]);
    expect(reader.read([pad(["rb"])], 920, options)?.pressed).toEqual(["rb"]);
  });

  test("a quick fresh press right after a page change is not swallowed", () => {
    const reader = new PadReader();
    expect(reader.read([pad(["rb"])], 20, options)?.pressed).toEqual([]);
    expect(reader.read([pad()], 50, options)?.released).toEqual([]);
    expect(reader.read([pad(["rb"])], 100, options)?.pressed).toEqual(["rb"]);
  });

  test("swapped pads confirm with the right-hand button", () => {
    const reader = settled();
    const frame = reader.read([pad(["b"])], 1010, { ...options, swapConfirm: true });
    expect(frame?.pressed).toEqual(["a"]);
  });

  test("another pad takes over when used", () => {
    const reader = settled();
    expect(reader.read([pad(), pad(["y"], [0, 0, 0, 0], 1)], 1010, options)).toMatchObject({
      index: 1,
      pressed: ["y"],
    });
  });
});

describe("steps", () => {
  test("a held direction steps, waits, then repeats faster", () => {
    const reader = settled();
    const steps: number[] = [];
    for (let now = 1010; now < 3000; now += 10) {
      if (reader.read([pad(["down"])], now, options)?.step) {
        steps.push(now);
      }
    }
    expect(steps[1] - steps[0]).toBeGreaterThanOrEqual(360);
    expect(steps[2] - steps[1]).toBeLessThan(200);
    expect(steps.at(-1)! - steps.at(-2)!).toBeLessThan(steps[2] - steps[1]);
  });

  /** What a stick at these places, 10 ms apart, comes to. */
  const stepsOf = (places: [x: number, y: number][]) => {
    const reader = settled();
    return places.map(
      ([x, y], index) => reader.read([pad([], [x, y, 0, 0])], 1010 + index * 10, options)?.step,
    );
  };
  const at = (degrees: number, length = 1): [number, number] => [
    Math.sin((degrees * Math.PI) / 180) * length,
    -Math.cos((degrees * Math.PI) / 180) * length,
  ];

  test("a stick wobbling near its threshold does not step twice", () => {
    const steps = stepsOf([0.8, 0.55, 0.62, 0.5, 0.7].map((x) => [x, 0]));
    expect(steps.filter(Boolean)).toEqual([{ dir: "right", repeat: false, stick: true }]);
  });

  test("the stick has eight directions, the straight ones a little wider", () => {
    const named = (degrees: number) => {
      const step = stepsOf([at(degrees)])[0];
      return [step?.dir, step?.aside].filter(Boolean).join("-");
    };
    expect([0, 24, -24].map(named)).toEqual(["up", "up", "up"]);
    expect([26, 45, 48].map(named)).toEqual(["up-right", "up-right", "up-right"]);
    expect([64, 66, 90, 114].map(named)).toEqual(["right-up", "right", "right", "right"]);
    expect([135, 180, 225, 270, 315].map(named)).toEqual([
      "down-right",
      "down",
      "down-left",
      "left",
      "up-left",
    ]);
  });

  test("a thumb that wanders while held does not step again, and one that turns does", () => {
    expect(stepsOf([at(0), at(40), at(60), at(20)]).filter(Boolean)).toHaveLength(1);
    expect(
      stepsOf([at(180), at(135), at(90)])
        .filter((step) => step)
        .map((step) => step?.dir),
    ).toEqual(["down", "right"]);
  });

  test("repeats follow a held diagonal, which does not flicker at its border", () => {
    const reader = settled();
    const names: string[] = [];
    for (let now = 1010, frame = 0; now < 2200; now += 10, frame += 1) {
      const [x, y] = at(frame === 0 ? 45 : frame % 2 ? 22 : 28);
      const step = reader.read([pad([], [x, y, 0, 0])], now, options)?.step;
      if (step) {
        names.push(`${step.dir}-${step.aside}`);
      }
    }
    expect(names.length).toBeGreaterThan(5);
    expect(new Set(names)).toEqual(new Set(["up-right"]));
  });

  test("a push is read where it ends, not where it begins to count", () => {
    // Curving from straight up to the corner on its way out.
    expect(stepsOf([at(5, 0.4), at(15, 0.7), at(30, 0.85), at(45)]).at(-1)).toEqual({
      dir: "up",
      aside: "right",
      repeat: false,
      stick: true,
    });
    // A flick that is already on its way back, and a push that only goes half way.
    expect(stepsOf([at(45, 0.8), at(20, 0.3)]).at(-1)).toMatchObject({ aside: "right" });
    expect(stepsOf([at(90, 0.75), at(90, 0.75)]).at(-1)).toMatchObject({ dir: "right" });
    // Slowly further and further: it does not wait for ever.
    const slow = Array.from({ length: 12 }, (_, i) => at(90, 0.66 + i * 0.01));
    expect(stepsOf(slow).findIndex(Boolean)).toBeLessThanOrEqual(6);
  });
});

test("View and Menu together report the chord once and not their own releases", () => {
  const reader = settled();
  expect(reader.read([pad(["view", "menu"])], 1010, options)?.chord).toBe(false);
  expect(reader.read([pad(["view", "menu"])], 1800, options)?.chord).toBe(true);
  expect(reader.read([pad(["view", "menu"])], 1900, options)?.chord).toBe(false);
  expect(reader.read([pad(["menu"])], 1910, options)?.released).toEqual([]);
  expect(reader.read([pad()], 1920, options)?.released).toEqual([]);
});

test("the deadzone swallows drift and starts from zero at its edge", () => {
  expect(applyDeadzone(0.1, 0.05, 0.15)).toEqual({ x: 0, y: 0 });
  expect(applyDeadzone(0.16, 0, 0.15).x).toBeLessThan(0.02);
  expect(applyDeadzone(1, 0, 0.15).x).toBeCloseTo(1);
});
