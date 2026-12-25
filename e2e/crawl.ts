import { type Page } from "@playwright/test";

import { type FakePad } from "./pad.ts";

type Dir = "up" | "down" | "left" | "right";

export interface Stop {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  scroll: number;
}

/** Everything a person would call clickable that can be seen and hit right now. */
const VISIBLE = `() => {
  const found = [];
  const visit = (root) => {
    for (const element of root.querySelectorAll("*")) {
      if (element.shadowRoot) visit(element.shadowRoot);
      if (!element.matches("a[href], button, input, select, textarea, summary, [role=button], [role=switch], [role=tab], [role=combobox], [role=slider]")) continue;
      if (element.matches(":disabled, [aria-hidden=true], [tabindex='-1']:not(input)") || element.closest("[inert]")) continue;
      const box = element.getBoundingClientRect();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      if (box.width < 5 || box.height < 5 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      let hit = document.elementFromPoint(x, y);
      while (hit?.shadowRoot?.elementFromPoint(x, y) && hit.shadowRoot.elementFromPoint(x, y) !== hit) hit = hit.shadowRoot.elementFromPoint(x, y);
      if (!hit || !(element.contains(hit) || hit.contains(element))) continue;
      found.push({ name: (element.getAttribute("aria-label") || element.innerText || element.title || element.localName).replace(/\\s+/g, " ").trim().slice(0, 40), x: box.x, y: box.y, width: box.width, height: box.height });
    }
  };
  visit(document);
  return found;
}`;

async function here(page: Page, pad: FakePad): Promise<Stop | null> {
  const ring = await pad.ring();
  const { name, scroll } = await page.evaluate(() => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) {
      active = active.shadowRoot.activeElement;
    }
    const label = document.getElementById(active?.getAttribute("aria-labelledby") ?? "");
    const text =
      active?.getAttribute("aria-label") ||
      label?.textContent ||
      active?.textContent ||
      active?.localName;
    let total = 0;
    for (const element of document.querySelectorAll("*")) {
      total += element.scrollTop + element.scrollLeft;
    }
    return { name: (text ?? "").replace(/\s+/g, " ").trim().slice(0, 40), scroll: total };
  });
  return ring && { ...ring, name, scroll };
}

function isSame(a: Stop | null, b: Stop | null): boolean {
  return (
    a !== null &&
    b !== null &&
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width) < 6 &&
    Math.abs(a.scroll - b.scroll) < 3
  );
}

/** What is clickable past the ring in a direction, fully outside it. */
function beyond(from: Stop, dir: Dir, all: Omit<Stop, "scroll">[]): string[] {
  const isPast: Record<Dir, (other: Omit<Stop, "scroll">) => boolean> = {
    left: (other) => other.x + other.width <= from.x + 8,
    right: (other) => other.x >= from.x + from.width - 8,
    up: (other) => other.y + other.height <= from.y + 8,
    down: (other) => other.y >= from.y + from.height - 8,
  };
  return all.filter(isPast[dir]).map(({ name }) => name);
}

export interface CrawlReport {
  /** Presses that did nothing although something clickable was that way. */
  deadEnds: string[];
  presses: number;
  /** Everything that got focus, in order. */
  stops: string[];
}

/**
 * Walks a page the way someone exploring it would: down through it, trying left and right at every
 * stop and coming back, then up again.
 */
export async function crawl(
  page: Page,
  pad: FakePad,
  {
    steps,
    budget = 40_000,
    sideways = true,
  }: { steps: number; budget?: number; sideways?: boolean },
): Promise<CrawlReport> {
  // Nothing glides, so there is nothing to wait for.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const until = Date.now() + budget;
  const deadEnds: string[] = [];
  const stops: string[] = [];
  let presses = 0;
  const press = async (dir: Dir): Promise<boolean> => {
    const before = await here(page, pad);
    const around = before ? await page.evaluate<Omit<Stop, "scroll">[]>(`(${VISIBLE})()`) : [];
    await pad.tap(dir);
    presses += 1;
    await page.waitForTimeout(30);
    const after = await here(page, pad);
    if (after) {
      stops.push(after.name);
    }
    if (!before || !isSame(before, after)) {
      return true;
    }
    const missed = beyond(before, dir, around);
    if (missed.length > 0) {
      deadEnds.push(
        `${dir} from "${before.name}" (${Math.round(before.x)},${Math.round(before.y)}): ${missed.slice(0, 3).join(" | ")}`,
      );
    }
    return false;
  };
  for (const [on, sides] of [
    ["down", ["right", "left"]],
    ["up", ["left", "right"]],
  ] as const) {
    for (let step = 0; step < steps && Date.now() < until; step += 1) {
      for (const [index, side] of sideways ? sides.entries() : []) {
        let went = 0;
        while (went < 3 && (await press(side))) {
          went += 1;
        }
        for (const back of Array.from({ length: went }, () => sides[index === 0 ? 1 : 0])) {
          await press(back);
        }
      }
      if (!(await press(on))) {
        break;
      }
    }
  }
  return { deadEnds: [...new Set(deadEnds)], presses, stops };
}
