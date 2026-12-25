import { expect, test } from "vite-plus/test";

import { triggerSpeed } from "./speed.ts";

test("a trigger creeps at first, and only a long full pull goes really fast", () => {
  expect(triggerSpeed(0.05, 0)).toBe(0);
  expect(triggerSpeed(0.1, 0)).toBeLessThan(40);
  expect(triggerSpeed(0.25, 0)).toBeLessThan(120);
  expect(triggerSpeed(0.5, 0)).toBeLessThan(450);
  expect(triggerSpeed(1, 0)).toBeCloseTo(1800);
  expect(triggerSpeed(1, 1)).toBeCloseTo(1800);
  expect(triggerSpeed(1, 3)).toBeCloseTo(3200);
});
