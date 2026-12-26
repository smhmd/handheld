import { type Direction } from "../pad/buttons.ts";
import { type Rect } from "../shared/geometry.ts";
import { type Card } from "./cards.ts";
import { type Target } from "./collect.ts";
import { allRoots, hit, HOST_TAG, nameOf } from "./dom.ts";

const INTERACTIVE =
  "a[href], button, input, select, textarea, summary, [role=button], [role=link], [role=tab], [role=menuitem], [role=switch], [role=checkbox], [role=radio], [role=option], [role=combobox], [role=slider]";

function implicitRole(element: Element): string | null {
  switch (element.localName) {
    case "a":
      return element.hasAttribute("href") ? "link" : null;
    case "button":
    case "summary":
      return "button";
    case "textarea":
      return "textbox";
    case "select":
      return "combobox";
    case "article":
    case "dialog":
    case "main":
    case "video":
    case "img":
      return element.localName;
    case "nav":
      return "navigation";
    case "input": {
      const type = (element.getAttribute("type") ?? "text").toLowerCase();
      if (type === "checkbox") {
        return "checkbox";
      }
      if (type === "radio") {
        return "radio";
      }
      if (type === "range") {
        return "slider";
      }
      if (type === "button" || type === "submit" || type === "reset") {
        return "button";
      }
      return "textbox";
    }
    default:
      return /^h[1-6]$/.test(element.localName) ? "heading" : null;
  }
}

/**
 * Accessibility-tree style role: `button`, `link`, `article` for native elements, and
 * `role/tag` (e.g. `textbox/div`, `link/div`) when a generic element carries an ARIA role.
 */
export function tagOf(element: Element): string {
  const explicit = element.getAttribute("role");
  const native = implicitRole(element);
  if (explicit) {
    return explicit === native ? explicit : `${explicit}/${element.localName}`;
  }
  return native ?? element.localName;
}

/** Compact rect `@(x,y wxh)` in integer viewport pixels. */
export function rectTag(rect: Rect): string {
  const x = Math.round(rect.left);
  const y = Math.round(rect.top);
  const w = Math.round(rect.right - rect.left);
  const h = Math.round(rect.bottom - rect.top);
  return `@(${x},${y} ${w}x${h})`;
}

/** Compact one-line summary: `button "Close" @(x,y wxh)` or `textbox/div "Post text" @(x,y wxh)`. */
export function describeElement(element: Element, rect?: Rect): string {
  const label = nameOf(element).slice(0, 36);
  const box = rect ?? element.getBoundingClientRect();
  const quoted = label ? ` ${JSON.stringify(label)}` : "";
  return `${tagOf(element)}${quoted} ${rectTag(box)}`;
}

function isPast(from: Rect, box: DOMRect, dir: Direction): boolean {
  switch (dir) {
    case "left":
      return box.right <= from.left + 8;
    case "right":
      return box.left >= from.right - 8;
    case "up":
      return box.bottom <= from.top + 8;
    default:
      return box.top >= from.bottom - 8;
  }
}

function distance(from: Rect, box: DOMRect): number {
  const fx = (from.left + from.right) / 2;
  const fy = (from.top + from.bottom) / 2;
  const bx = box.left + box.width / 2;
  const by = box.top + box.height / 2;
  return Math.hypot(bx - fx, by - fy);
}

/**
 * Inspects what visible clickable elements actually lie in `dir` when a move hits a dead end,
 * tagging each with whether it was in stops, inside a card, covered, or not collected.
 */
export function diagnoseDeadEnd(
  dir: Direction,
  from: Rect,
  focus: Element | null,
  targets: readonly Target[],
  cards: readonly Card[],
  scroller: Element | null,
): string[] {
  const targetSet = new Set(targets.map(({ item }) => item));
  const stopSet = new Set(cards.map(({ main }) => main.item));
  const cardElements = new Set(cards.map(({ element }) => element));

  const seen = new Set<Element>();
  const found: { dist: number; text: string }[] = [];

  for (const root of allRoots()) {
    for (const element of root.querySelectorAll(INTERACTIVE)) {
      if (seen.has(element) || element === focus || element.closest(HOST_TAG)) {
        continue;
      }
      if (
        element.matches(":disabled, [aria-hidden=true]") ||
        element.closest("[inert], [aria-hidden=true]")
      ) {
        continue;
      }
      const box = element.getBoundingClientRect();
      if (
        box.width < 5 ||
        box.height < 5 ||
        box.right <= 0 ||
        box.bottom <= 0 ||
        box.left >= innerWidth ||
        box.top >= innerHeight ||
        !isPast(from, box, dir)
      ) {
        continue;
      }
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
        continue;
      }
      seen.add(element);

      let reason: string;
      if (stopSet.has(element)) {
        reason = "in-stops";
      } else if (targetSet.has(element)) {
        const insideCard = [...cardElements].some((card) => card.contains(element));
        reason = insideCard ? "in-card" : "in-targets";
      } else {
        const topHit = hit(box.left + box.width / 2, box.top + box.height / 2);
        reason =
          topHit && !element.contains(topHit) && !topHit.contains(element)
            ? `covered:${tagOf(topHit)}`
            : "not-collected";
      }

      found.push({
        dist: distance(from, box),
        text: `${describeElement(element, box)} [${reason}]`,
      });
    }
  }

  found.sort((a, b) => a.dist - b.dist);
  const top = found.slice(0, 5).map(({ text }) => text);
  const scroll = `${Math.round(scrollX)},${Math.round(scrollY)}`;
  const scrollerTag = scroller ? tagOf(scroller) : "none";
  const meta = `stops=${cards.length} targets=${targets.length} scroller=${scrollerTag} scroll=${scroll}`;
  return top.length > 0 ? [meta, `visible ${dir}: ${top.join(" · ")}`] : [meta];
}
