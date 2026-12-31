import { expect, test } from "vite-plus/test";

import { newsIn, readPlayer } from "./player.ts";

test("time passing is not news, and pausing is", () => {
  const video = document.createElement("video");
  const player = { video, container: video, rect: { left: 0, top: 0, right: 9, bottom: 9 } };
  const state = readPlayer(player, "main", true);
  expect(newsIn({ ...state, time: state.time + 30, running: !state.running })).toBe(newsIn(state));
  expect(newsIn({ ...state, paused: !state.paused })).not.toBe(newsIn(state));
});
