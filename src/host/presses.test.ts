import { describe, expect, test } from "vite-plus/test";

import { type Button } from "../pad/buttons.ts";
import { type ActionId } from "../shared/actions.ts";
import { type HoldTime } from "../shared/settings.ts";
import { type Layer } from "./layer.ts";
import { CLOSE_HOLD_MS, HOLD_MS, HOLD_SHOWS_MS, PressTracker } from "./presses.ts";

function harness(holds: Partial<Record<Button, ActionId>> = {}, holdTime: HoldTime = "normal") {
  const events: string[] = [];
  const layers: Layer[] = [];
  const tracker = new PressTracker({
    top: () => layers.at(-1),
    hasLayer: (layer) => layers.includes(layer),
    holdOf: (button) => holds[button] ?? null,
    holdTime: () => holdTime,
    onTap: (button, layer) => {
      events.push(`tap:${button}:${layer?.name ?? "page"}`);
      return layer?.press?.(button) === true;
    },
    onHold: (action) => events.push(`hold:${action}`),
    onShowHold: (button, action, ms) => events.push(`show:${button}:${action}:${ms}`),
    onEndHold: (done) => events.push(`end:${done}`),
  });
  return { tracker, events, layers };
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
      `show:b:close-tab:${CLOSE_HOLD_MS - HOLD_SHOWS_MS}`,
      "end:false",
      "tap:b:page",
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

  test("a layer opening mid-press cancels a pending hold and swallows its release", () => {
    const { tracker, events, layers } = harness({ y: "launcher" });
    tracker.press("y", 0);
    tracker.tick(HOLD_SHOWS_MS + 10);
    layers.push({ name: "menu", prompts: () => [] });
    tracker.tick(HOLD_SHOWS_MS + 20);
    tracker.release("y");
    expect(events).toEqual([`show:y:launcher:${HOLD_MS - HOLD_SHOWS_MS}`, "end:false"]);
  });

  test("buttons without holds tap immediately and deliver release only to their owning layer", () => {
    const { tracker, events, layers } = harness();
    const cursor: Layer = {
      name: "cursor",
      prompts: () => [],
      press: () => true,
      release: (button) => events.push(`release:${button}:cursor`),
    };
    layers.push(cursor);
    tracker.press("a", 0);
    expect(events).toEqual(["tap:a:cursor"]);
    tracker.release("a");
    expect(events).toEqual(["tap:a:cursor", "release:a:cursor"]);
  });
});
