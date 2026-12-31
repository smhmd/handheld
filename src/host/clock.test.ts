import { expect, test } from "vite-plus/test";

import { type PlayerState } from "../shared/messages.ts";
import { playTime, repeatedSeek } from "./clock.ts";

const film: PlayerState = {
  paused: false,
  volume: 1,
  muted: false,
  fullscreen: false,
  skip: null,
  remote: null,
  watchable: false,
  page: "",
  time: 151,
  duration: 605,
  running: true,
  speed: 2,
  floating: null,
};

test("the time counts on between reports, and not while the video stands still", () => {
  expect(playTime(film, 0)).toBe("2:31 / 10:05");
  expect(playTime(film, 5000)).toBe("2:41 / 10:05");
  expect(playTime({ ...film, running: false }, 5000)).toBe("2:31 / 10:05");
  expect(playTime(film, 9_000_000)).toBe("10:05 / 10:05");
  expect(playTime({ ...film, duration: 7265 }, 0)).toBe("0:02:31 / 2:01:05");
  expect(playTime({ ...film, duration: null }, 0)).toBe("2:31");
  expect(playTime({ ...film, duration: "live" }, 0)).toBe("Live");
});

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
