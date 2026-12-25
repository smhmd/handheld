import { expect, test } from "vite-plus/test";

import { random } from "../../e2e/random.ts";
import { type Direction } from "../pad/buttons.ts";
import { rankCandidates, type Candidate } from "./geometry.ts";

const DIRECTIONS: Direction[] = ["up", "down", "left", "right"];

/** Boxes on a jittered grid with gaps, the way real layouts are irregular. */
function layout(next: () => number): Candidate<number>[] {
  const boxes: Candidate<number>[] = [];
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      if (next() < 0.25) {
        continue;
      }
      const left = column * 220 + next() * 60;
      const top = row * 130 + next() * 30;
      boxes.push({
        item: boxes.length,
        rect: { left, top, right: left + 40 + next() * 110, bottom: top + 16 + next() * 80 },
      });
    }
  }
  return boxes;
}

test("in any layout everything can be reached with the D-pad", () => {
  for (let seed = 1; seed <= 400; seed += 1) {
    const boxes = layout(random(seed));
    const reached = new Set([0]);
    const queue = [0];
    for (const at of queue) {
      const source = boxes[at];
      const others = boxes.filter((box) => box !== source);
      for (const dir of DIRECTIONS) {
        const best = rankCandidates(source.rect, dir, others)[0];
        if (best && !reached.has(best.item)) {
          reached.add(best.item);
          queue.push(best.item);
        }
      }
    }
    const missed = boxes.filter(({ item }) => !reached.has(item));
    expect(missed, `seed ${seed}`).toEqual([]);
  }
});

test("a move always makes progress, so holding a direction ends", () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const boxes = layout(random(seed));
    for (const dir of DIRECTIONS) {
      let at = boxes[Math.floor(boxes.length / 2)];
      for (let step = 0; step <= boxes.length; step += 1) {
        const source = at;
        const next = rankCandidates(
          source.rect,
          dir,
          boxes.filter((box) => box !== source),
        )[0];
        if (!next) {
          break;
        }
        expect(step, `seed ${seed} ${dir} goes round in circles`).toBeLessThan(boxes.length);
        at = next;
      }
    }
  }
});
