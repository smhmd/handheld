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
/** Two alike are enough when they are large and of matching size, as in a shelf of two videos. */
const PAIR_SCREEN_SHARE = 0.06;
const MAX_CLIMB = 14;
const MIN_WIDTH = 40;
const MIN_HEIGHT = 14;
/** Something filled to this share with repeats is a row or a list of cards, not a card. */
const LIST_SHARE = 0.3;
/** A large box around a small link is a stretch of text, better read than jumped to. */
const TEXT_BOX = { screen: 0.35, main: 0.2 };
/** Controls that stand on their own count as stops too, but links in running text do not. */
const LOOSE_HEIGHT = 26;

/**
 * What makes siblings alike. Ids count without their digits: "post-1" and "post-2" are repeats, but
 * "title" and "description" are parts of one thing, even when a framework gives them one class.
 */
function looks(element: Element): string {
  const id = element.id.replaceAll(/\d+/g, "");
  return [element.localName, element.classList[0], id, element.getAttribute("role")].join("|");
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

function isRepeated(element: Element): boolean {
  const family = repeats(element);
  if (family.length !== 2) {
    return family.length >= MIN_SIBLINGS;
  }
  const [a, b] = family.map((member) => member.getBoundingClientRect());
  return (
    a !== undefined &&
    b !== undefined &&
    Math.abs(a.width - b.width) < a.width * 0.1 &&
    Math.abs(a.height - b.height) < Math.max(a.height, b.height) * 0.4 &&
    Math.min(a.width * a.height, b.width * b.height) > innerWidth * innerHeight * PAIR_SCREEN_SHARE
  );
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
    if (current.localName === "p" || !isRepeated(current)) {
      continue;
    }
    const rect = toRect(current.getBoundingClientRect());
    if (isCardSized(rect)) {
      repeating.push({ element: current, rect });
    }
  }
  let found: { element: Element; rect: Rect } | null = null;
  for (const candidate of repeating) {
    if (found) {
      const peers = repeats(found.element).map((peer) =>
        area(toRect(peer.getBoundingClientRect())),
      );
      const filled = peers.reduce((sum, peer) => sum + peer, 0);
      if (peers.length > 1 && filled > area(candidate.rect) * LIST_SHARE) {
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

function standalone(target: Target): Card {
  return { element: target.item, rect: target.rect, main: target };
}

export function findCards(targets: readonly Target[]): Card[] {
  const groups = new Map<Element, Target[]>();
  const loose: Card[] = [];
  for (const target of targets) {
    const element = cardAround(target.item);
    if (element) {
      groups.set(element, [...(groups.get(element) ?? []), target]);
    } else if (standsAlone(target)) {
      loose.push(standalone(target));
    }
  }
  const cards: Card[] = [];
  for (const [element, members] of groups) {
    const rect = toRect(element.getBoundingClientRect());
    const main = mainOf(element, rect, members);
    const isText =
      main &&
      area(rect) > innerWidth * innerHeight * TEXT_BOX.screen &&
      area(main.rect) < area(rect) * TEXT_BOX.main;
    if (isText) {
      loose.push(...members.filter(standsAlone).map(standalone));
    } else if (main) {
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
