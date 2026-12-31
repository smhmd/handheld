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

  test("a stick wobbling near its threshold does not step twice", () => {
    const reader = settled();
    const tilts = [0.8, 0.55, 0.62, 0.5, 0.7];
    const steps = tilts.map(
      (x, index) => reader.read([pad([], [x, 0, 0, 0])], 1010 + index * 10, options)?.step,
    );
    expect(steps.filter(Boolean)).toEqual([
      { dir: "right", repeat: false, stick: true, aim: { x: 1, y: 0 } },
    ]);
  });

  test("a slightly diagonal hold keeps its direction", () => {
    const reader = settled();
    expect(reader.read([pad([], [0.1, 0.9, 0, 0])], 1010, options)?.step?.dir).toBe("down");
    expect(reader.read([pad([], [0.75, 0.7, 0, 0])], 1020, options)?.step).toBeNull();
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
