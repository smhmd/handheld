import { area, intersection, type Rect, toRect } from "../shared/geometry.ts";
import { type Target } from "./collect.ts";
import { ancestors, containsDeep, hit, isVisible } from "./dom.ts";

/**
 * Panels that lie over the page: what a button opened beside itself, or a menu without a role. The
 * page behind one is still there, but what it hides is not there to go to.
 */

const LEAST = { width: 120, height: 80 };
/** Larger than this, it is the page. */
const MOST = 0.9;
/** Something is hidden once this share of it lies behind a panel. */
const HIDDEN = 0.7;

let current: readonly Element[] = [];
/** The one that appeared after the last press. */
let opened: Element | null = null;

function isDrawn({ backgroundColor, backgroundImage, boxShadow }: CSSStyleDeclaration): boolean {
  const isClear = /^(transparent|rgba\(.*, 0\))$/.test(backgroundColor);
  return !isClear || backgroundImage !== "none" || boxShadow !== "none";
}

/** Whether what can be hit all over a box belongs to it, so that nothing lies over it in turn. */
function isOnTop(element: Element, { left, top, right, bottom }: Rect): boolean {
  const points = [
    [0.5, 0.5],
    [0.1, 0.1],
    [0.9, 0.1],
    [0.1, 0.9],
    [0.9, 0.9],
  ] as const;
  const own = points.filter(([x, y]) => {
    const at = hit(left + (right - left) * x, top + (bottom - top) * y);
    return at !== null && containsDeep(element, at);
  });
  return own.length > points.length / 2;
}

function isPanel(element: Element, targets: readonly Target[]): boolean {
  const style = getComputedStyle(element);
  if ((style.position !== "absolute" && style.position !== "fixed") || !isDrawn(style)) {
    return false;
  }
  const rect = toRect(element.getBoundingClientRect());
  const shown = intersection(rect, { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
  return (
    rect.right - rect.left >= LEAST.width &&
    rect.bottom - rect.top >= LEAST.height &&
    area(shown) > 0 &&
    // All of it, or a page placed in one such box would become a panel by scrolling.
    area(rect) < innerWidth * innerHeight * MOST &&
    // Lying over nothing, it is a part of the page like any other.
    targets.some(
      (target) =>
        area(intersection(target.rect, rect)) > area(target.rect) * HIDDEN &&
        !containsDeep(element, target.item) &&
        !containsDeep(target.item, element),
    ) &&
    isOnTop(element, shown)
  );
}

/** The panels among what holds some targets. The outermost of several within each other. */
export function findPanels(targets: readonly Target[]): readonly Element[] {
  const asked = new Set<Element>();
  const found = new Set<Element>();
  for (const { item } of targets) {
    for (const parent of ancestors(item)) {
      if (asked.has(parent)) {
        break;
      }
      asked.add(parent);
      if (isPanel(parent, targets)) {
        found.add(parent);
      }
    }
  }
  current = [...found].filter(
    (panel) => ![...ancestors(panel)].some((parent) => found.has(parent)),
  );
  return current;
}

export function isKnownPanel(element: Element): boolean {
  return current.includes(element);
}

/** Notes which panel is new since a press, for closing it again. Answers whether there is one. */
export function notePanels(before: readonly Element[]): boolean {
  const panel = current.findLast((element) => !before.includes(element) && element !== opened);
  opened = panel ?? opened;
  return panel !== undefined;
}

export function knownPanels(): readonly Element[] {
  return current;
}

export function openedPanel(): Element | null {
  return opened?.isConnected && isVisible(opened) ? opened : null;
}
