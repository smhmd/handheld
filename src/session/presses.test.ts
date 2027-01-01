import { describe, expect, test } from "vite-plus/test";

import { type Button } from "../pad/buttons.ts";
import { type ActionId } from "../shared/actions.ts";
import { type HoldTime } from "../shared/settings.ts";
import { CLOSE_HOLD_MS, HOLD_MS, HOLD_SHOWS_MS, PressTracker } from "./presses.ts";

function harness(holds: Partial<Record<Button, ActionId>> = {}, holdTime: HoldTime = "normal") {
  const events: string[] = [];
  const note = (event: string): void => {
    events.push(event);
  };
  const tracker = new PressTracker({
    holdOf: (button) => holds[button] ?? null,
    holdTime: () => holdTime,
    onTap: (button) => note(`tap:${button}`),
    onHold: (_, action) => note(`hold:${action}`),
    onShowHold: ({ button, action, ms }) => note(`show:${button}:${action}:${ms}`),
    onEndHold: (isDone) => note(`end:${isDone}`),
  });
  return { tracker, events };
}

describe("PressTracker", () => {
  test("a hold shows once after HOLD_SHOWS_MS and fires once at HOLD_MS", () => {
    const { tracker, events } = harness({ y: "launcher" });
    tracker.press("y", 0);
    tracker.tick(100);
    expect(events).toEqual([]);
    tracker.tick(HOLD_SHOWS_MS);
    tracker.tick(400);
    tracker.tick(600);
    expect(events).toEqual([`show:y:launcher:${HOLD_MS - HOLD_SHOWS_MS}`]);
    tracker.tick(HOLD_MS);
    tracker.release("y");
    expect(events).toEqual([
      `show:y:launcher:${HOLD_MS - HOLD_SHOWS_MS}`,
      "end:true",
      "hold:launcher",
    ]);
  });

  test("the setting makes both holds shorter or longer", () => {
    for (const [holdTime, scale] of [["short", 0.65] as const, ["long", 1.5] as const]) {
      for (const [action, ms] of [
        ["launcher", HOLD_MS] as const,
        ["close-tab", CLOSE_HOLD_MS] as const,
      ]) {
        const { tracker, events } = harness({ y: action }, holdTime);
        tracker.press("y", 0);
        tracker.tick(ms * scale - 1);
        expect(events).not.toContain(`hold:${action}`);
        tracker.tick(ms * scale);
        expect(events).toContain(`hold:${action}`);
      }
    }
  });

  test("a press that wakes the pad can be held, but does nothing as a tap", () => {
    const { tracker, events } = harness({ y: "launcher" });
    tracker.press("y", 0, true);
    tracker.press("a", 0, true);
    tracker.tick(50);
    tracker.release("y");
    tracker.release("a");
    expect(events).toEqual([]);
    tracker.press("y", 100, true);
    tracker.tick(100 + HOLD_MS);
    expect(events).toContain("hold:launcher");
  });

  test("releasing during a hold cancels the ring and still fires a tap", () => {
    const { tracker, events } = harness({ b: "close-tab" });
    tracker.press("b", 0);
    tracker.tick(HOLD_SHOWS_MS + 50);
    tracker.release("b");
    expect(events).toEqual([
      `show:b:close-tab:${CLOSE_HOLD_MS - HOLD_SHOWS_MS - 50}`,
      "end:false",
      "tap:b",
    ]);
  });

  test("holding View and Menu together cancels both without tapping on release", () => {
    const { tracker, events } = harness({ view: "new-tab", menu: "reopen-tab" });
    tracker.press("view", 0);
    tracker.press("menu", 20);
    tracker.tick(50);
    tracker.release("view");
    tracker.release("menu");
    expect(events).toEqual([]);
  });

  test("once cleared, a hold stops and letting go does nothing", () => {
    const { tracker, events } = harness({ y: "launcher" });
    tracker.press("y", 0);
    tracker.tick(HOLD_SHOWS_MS);
    tracker.clear();
    tracker.tick(HOLD_MS);
    tracker.release("y");
    expect(events).toEqual([`show:y:launcher:${HOLD_MS - HOLD_SHOWS_MS}`, "end:false"]);
  });

  test("a button that is not held for anything acts at once, and only once", () => {
    const { tracker, events } = harness();
    tracker.press("a", 0);
    expect(events).toEqual(["tap:a"]);
    tracker.tick(5000);
    tracker.release("a");
    expect(events).toEqual(["tap:a"]);
  });
});
