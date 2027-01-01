import { expect, test } from "vite-plus/test";

import { repeatedSeek } from "./clock.ts";

test("holding a direction crosses videos of any usual length in about 15 seconds", () => {
  const EVERY_MS = 75;
  const crossing = (duration: number): number => {
    let ms = 0;
    for (let at = 10; at < duration; at += repeatedSeek(duration, EVERY_MS)) {
      ms += EVERY_MS;
    }
    return ms / 1000;
  };
  for (const minutes of [10, 45, 100]) {
    expect(crossing(minutes * 60)).toBeGreaterThan(12);
    expect(crossing(minutes * 60)).toBeLessThan(17);
  }
});
