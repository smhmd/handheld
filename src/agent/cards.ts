import { area, center, type Rect, similarity, toRect } from "../shared/geometry.ts";
import { type Target } from "./collect.ts";
import { containsDeep, parentOf } from "./dom.ts";

/**
 * Pages repeat themselves: a grid of videos, a feed of posts, a list of results. A card is one of
 * those repeats, found by its siblings looking alike rather than by knowing the site. Moving by
 * cards skips the small controls inside them.
 */

export interface Card {
  element: Element;
  rect: Rect;
  /** What A does on the card. */
  main: Target;
}

const MIN_SIBLINGS = 3;
const MAX_CLIMB = 14;
const MIN_WIDTH = 40;
const MIN_HEIGHT = 14;
/** An ancestor holding repeats this large, relative to itself, is a row or the feed, not a card. */
const PART_OF_ROW = 0.18;
/** Controls that stand on their own count as stops too, but links in running text do not. */
const LOOSE_HEIGHT = 26;

function looks(element: Element): string {
  return `${element.localName}.${element.classList[0] ?? ""}#${element.getAttribute("role") ?? ""}`;
}

/** Siblings like this one, itself included, that hold something. */
function repeats(element: Element): Element[] {
  const root = element.getRootNode();
  const parent = element.parentElement ?? (root instanceof ShadowRoot ? root : null);
  const look = looks(element);
  return parent
    ? Array.from(parent.children).filter(
        (sibling) => looks(sibling) === look && sibling.childElementCount > 0,
      )
    : [];
}

function isCardSized(rect: Rect): boolean {
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  return (
    width >= MIN_WIDTH &&
    height >= MIN_HEIGHT &&
    height <= innerHeight * 2.5 &&
    area(rect) <= innerWidth * innerHeight * 1.5
  );
}

/** The outermost repeat around an element that is not itself made of large repeats. */
export function cardAround(element: Element): Element | null {
  const repeating: { element: Element; rect: Rect }[] = [];
  let steps = 0;
  for (
    let current: Element | null = element;
    current && steps < MAX_CLIMB;
    current = parentOf(current), steps += 1
  ) {
    if (current === document.body) {
      break;
    }
    if (current.localName === "p" || repeats(current).length < MIN_SIBLINGS) {
      continue;
    }
    const rect = toRect(current.getBoundingClientRect());
    if (isCardSized(rect)) {
      repeating.push({ element: current, rect });
    }
  }
  let found: { element: Element; rect: Rect } | null = null;
  for (const candidate of repeating) {
    const inner: Element | undefined = found?.element;
    if (inner && found && area(found.rect) > area(candidate.rect) * PART_OF_ROW) {
      const peers = repeats(inner).filter(
        (peer) => area(toRect(peer.getBoundingClientRect())) > area(candidate.rect) * PART_OF_ROW,
      );
      if (peers.length > 1) {
        break;
      }
    }
    found = candidate;
  }
  return found?.element ?? null;
}

function mainOf(card: Element, rect: Rect, targets: readonly Target[]): Target | undefined {
  const bySize = targets.toSorted((a, b) => area(b.rect) - area(a.rect));
  return (
    bySize.find(({ player, plays }) => player ?? plays) ??
    targets.find(({ item, rect: own }) => item === card || similarity(own, rect) > 0.75) ??
    targets.find(
      ({ item }) =>
        item.matches("h1 a, h2 a, h3 a, h4 a, a:has(h1, h2, h3, h4)") && card.contains(item),
    ) ??
    bySize.find(({ item }) => item.matches("a[href]")) ??
    bySize[0]
  );
}

/** Whether a target is worth stopping at when it belongs to no card. */
function standsAlone({ item, rect, player, plays }: Target): boolean {
  return (
    player !== undefined ||
    plays === true ||
    (rect.bottom - rect.top >= LOOSE_HEIGHT && item.closest("p") === null)
  );
}

export function findCards(targets: readonly Target[]): Card[] {
  const groups = new Map<Element, Target[]>();
  const loose: Card[] = [];
  for (const target of targets) {
    const element = cardAround(target.item);
    if (element) {
      groups.set(element, [...(groups.get(element) ?? []), target]);
    } else if (standsAlone(target)) {
      loose.push({ element: target.item, rect: target.rect, main: target });
    }
  }
  const cards: Card[] = [];
  for (const [element, members] of groups) {
    const rect = toRect(element.getBoundingClientRect());
    const main = mainOf(element, rect, members);
    if (main) {
      cards.push({ element, rect: area(rect) > 0 ? rect : main.rect, main });
    }
  }
  // Something large and loose may contain cards, such as a focusable feed. The cards win.
  return [
    ...cards,
    ...loose.filter(({ element }) => !cards.some((card) => containsDeep(element, card.element))),
  ];
}

/** The card nearest the middle of the screen, where someone who just scrolled is looking. */
export function centralCard(cards: readonly Card[], x: number): Card | undefined {
  const middle = innerHeight * 0.45;
  const distance = ({ rect, main }: Card): number => {
    const beyond = Math.max(0, rect.top - middle, middle - rect.bottom);
    const offCentre = Math.abs(center(rect).y - middle) * 0.2;
    const sideways = Math.max(0, rect.left - x, x - rect.right) * 0.5;
    return beyond + offCentre + sideways - ((main.player ?? main.plays) ? 60 : 0);
  };
  return cards.toSorted((a, b) => distance(a) - distance(b))[0];
}
