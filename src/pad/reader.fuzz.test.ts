import { expect, test } from "vite-plus/test";

import { random } from "../../e2e/random.ts";
import { BUTTONS, isDirection, type Button } from "./buttons.ts";
import { PadReader, type PadState } from "./reader.ts";

/** Whatever happens to a pad, every press must be reported once and end in at most one release. */
test("random input never doubles, invents or loses a press", () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const next = random(seed);
    const reader = new PadReader();
    const held = new Set<Button>();
    const reported = new Set<Button>();
    const options = { deadzone: 0.15, isSwapped: () => false };
    /** Down when the pad showed up, which is no press. */
    const ignored = new Set<Button>();
    let now = 1000;
    let chorded = false;
    // Collected, and asserted once: an assertion for every frame would take most of the time.
    const problems: string[] = [];
    const check = (holds: boolean, problem: string): void => {
      if (!holds) {
        problems.push(problem);
      }
    };
    for (let frame = 0; frame < 400; frame += 1) {
      now += 4 + next() * 60;
      if (next() < 0.3) {
        const button = BUTTONS[Math.floor(next() * BUTTONS.length)];
        if (!held.delete(button)) {
          held.add(button);
        }
      }
      const unplugged = next() < 0.01;
      if (unplugged) {
        held.clear();
        reported.clear();
      }
      const pad: PadState = {
        id: "pad",
        index: 0,
        connected: true,
        axes: [next() * 2 - 1, next() * 2 - 1, next() * 2 - 1, next() * 2 - 1],
        buttons: BUTTONS.map((name) => ({
          pressed: held.has(name),
          touched: held.has(name),
          value: held.has(name) ? 1 : 0,
        })),
      };
      const read = reader.read([unplugged ? null : pad], now, options);
      if (!read) {
        ignored.clear();
        continue;
      }
      for (const button of read.isNew ? held : ignored) {
        if (held.has(button)) {
          ignored.add(button);
        } else {
          ignored.delete(button);
        }
      }
      chorded ||= read.chord;
      for (const button of read.pressed) {
        check(held.has(button), `invented ${button}`);
        check(!reported.has(button), `doubled ${button}`);
        reported.add(button);
      }
      for (const button of read.released) {
        check(reported.delete(button), `released ${button} unpressed`);
      }
      // The chord swallows the releases of its two buttons.
      if (chorded && !held.has("view") && !held.has("menu")) {
        reported.delete("view");
        reported.delete("menu");
        chorded = false;
      }
      for (const button of held) {
        const isChord = chorded && (button === "view" || button === "menu");
        if (!isDirection(button) && !isChord && !ignored.has(button)) {
          check(reported.has(button), `lost ${button}`);
        }
      }
      check(Math.hypot(read.left.x, read.left.y) <= 1.0001, "stick beyond its edge");
    }
    expect(problems, `seed ${seed}`).toEqual([]);
  }
});
