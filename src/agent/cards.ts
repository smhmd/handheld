import { area, center, type Rect, similarity, toRect } from "../shared/geometry.ts";
import { type Target } from "./collect.ts";
import { ancestors, closest, containsDeep, nameOf, parentOf, postAround } from "./dom.ts";
import { gather, openedPost, outlineOf } from "./gather.ts";
import { isKnownPanel } from "./panels.ts";

/**
 * Pages repeat themselves: a grid of videos, a feed of posts, a list of results. A card is one of
 * those repeats, found by its siblings looking alike rather than by knowing the site. Moving by
 * cards skips the small controls inside them.
 */

export type Holds = "text" | "actions";

export interface Card {
  element: Element;
  rect: Rect;
  /** What A does on the card. */
  main: Target;
  /** Only a control on its own, listed here because it is a stop too. */
  isLoose?: boolean;
  /** Several things of which none is the main one, so A goes in: a text with links, a row of actions. */
  holds?: Holds;
}

const MIN_SIBLINGS = 3;
const ROW_HEIGHT = 64;
/** How far up the box is that a link is laid over. */
const MAX_COVERED = 5;
/** Two alike are enough when they are large and of matching size, as in a shelf of two videos. */
const PAIR_SCREEN_SHARE = 0.06;
const MAX_CLIMB = 14;
const MIN_WIDTH = 40;
const MIN_HEIGHT = 14;
/** Something filled to this share with repeats is a row or a list of cards, not a card. */
const LIST_SHARE = 0.3;
/** A large box around a small link is a stretch of text, better read than jumped to. */
const TEXT_BOX = { screen: 0.35, main: 0.2 };
const HEADING_LINK = "h1 a, h2 a, h3 a, h4 a, a:has(h1, h2, h3, h4)";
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

/** Siblings that look alike, by element. Good for one search only, since pages change. */
type Families = Map<Element, Element[]>;

/** Siblings like this one, itself included, that hold something. */
function repeats(element: Element, families: Families): Element[] {
  const known = families.get(element);
  if (known) {
    return known;
  }
  const root = element.getRootNode();
  const parent = element.parentElement ?? (root instanceof ShadowRoot ? root : null);
  const look = looks(element);
  const family = parent
    ? Array.from(parent.children).filter(
        (sibling) => sibling.childElementCount > 0 && looks(sibling) === look,
      )
    : [];
  // In a long list, comparing every item with every other would take most of the search.
  for (const member of [element, ...family]) {
    families.set(member, family);
  }
  return family;
}

function isRepeated(element: Element, families: Families): boolean {
  const family = repeats(element, families);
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
export function cardAround(element: Element, families: Families = new Map()): Element | null {
  if (openedPost(element)) {
    // What the page is about is there in full. Its parts are what there is to go to.
    return null;
  }
  const repeating: { element: Element; rect: Rect }[] = [];
  let steps = 0;
  // Where the page says what a post is, whatever repeats within one does not matter.
  const post = postAround(element);
  const isWhole = post !== null && isCardSized(toRect(post.getBoundingClientRect()));
  for (
    let current: Element | null = isWhole ? post : element;
    current && steps < MAX_CLIMB;
    current = parentOf(current), steps += 1
  ) {
    if (current === document.body || isKnownPanel(current)) {
      break;
    }
    const isPost = isWhole && current === post;
    if (!isPost && (current.localName === "p" || !isRepeated(current, families))) {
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
      const peers = repeats(found.element, families).map((peer) =>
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

/** In a row, what it is about comes first: the file before its last change, the title before its site. */
function leadingLink(targets: readonly Target[]): Target | undefined {
  return targets
    .filter(({ item }) => {
      const text = item.textContent?.trim() ?? "";
      return item.matches("a[href]") && text.length > 1 && !/^\d+$/.test(text);
    })
    .toSorted((a, b) => a.rect.left - b.rect.left)[0];
}

function mainOf(card: Element, rect: Rect, targets: readonly Target[]): Target | undefined {
  const bySize = targets.toSorted((a, b) => area(b.rect) - area(a.rect));
  return (
    targets.find(
      ({ item, rect: own }) =>
        item === card || postAround(item) === item || similarity(own, rect) > 0.75,
    ) ??
    // A silent loop is a picture that moves, and A opens what a picture belongs to.
    bySize.find(({ player, plays }) => plays === true || player?.isLoop === false) ??
    targets.find(({ item }) => item.matches(HEADING_LINK) && card.contains(item)) ??
    (rect.bottom - rect.top < ROW_HEIGHT ? leadingLink(targets) : undefined) ??
    bySize.find(({ item }) => item.matches("a[href]")) ??
    bySize[0]
  );
}

/**
 * What sits right under a card and belongs to it, though the page made it a separate row: the points
 * and comments under a story, for example. Kept by card element, which stands for the whole card.
 */
const tails = new WeakMap<Element, Element[]>();

function partsOf(card: Element): Element[] {
  return [card, ...(tails.get(card) ?? []).filter((part) => part.isConnected)];
}

export function cardHolds(card: Element, element: Element): boolean {
  return partsOf(card).some((part) => containsDeep(part, element));
}

export function cardRect(card: Element): Rect {
  return (outlineOf(card) ?? partsOf(card))
    .map((part) => toRect(part.getBoundingClientRect()))
    .filter((rect) => area(rect) > 0)
    .reduce(
      (all, rect) => ({
        left: Math.min(all.left, rect.left),
        top: Math.min(all.top, rect.top),
        right: Math.max(all.right, rect.right),
        bottom: Math.max(all.bottom, rect.bottom),
      }),
      { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity },
    );
}

const TAIL_GAP = 12;

/** The card this row trails after, if any: a sibling directly above it. */
function cardAbove(row: Element, cards: ReadonlyMap<Element, unknown>): Element | null {
  for (
    let above = row.previousElementSibling, steps = 0;
    above && steps < 3;
    above = above.previousElementSibling, steps += 1
  ) {
    // Rows trail after rows. A paragraph under a picture is not part of it.
    if (cards.has(above) && above.localName === row.localName) {
      const gap = row.getBoundingClientRect().top - above.getBoundingClientRect().bottom;
      return Math.abs(gap) < TAIL_GAP ? above : null;
    }
  }
  return null;
}

/** The paragraph, cell or line that holds a link in running text. */
function blockAround(element: Element): Element {
  let block = element;
  if (!getComputedStyle(element).display.startsWith("inline")) {
    return element;
  }
  for (let parent = parentOf(element); parent; parent = parentOf(parent)) {
    block = parent;
    if (!getComputedStyle(parent).display.startsWith("inline")) {
      break;
    }
  }
  return block;
}

/** Spaces and line breaks between tags are not something to read. */
const lengthOf = (element: Element): number =>
  (element.textContent ?? "").replaceAll(/\s+/g, " ").trim().length;

/** Whether a block is something to read with links in it, rather than a row of links. */
function isProse(block: Element, links: readonly Target[]): boolean {
  const inLinks = links.reduce((sum, { item }) => sum + lengthOf(item), 0);
  return links.length > 1 && lengthOf(block) - inLinks > inLinks;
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
  return { element: target.item, rect: target.rect, main: target, isLoose: true };
}

/**
 * The box a link is laid over as a whole, other controls included, so that clicking anywhere in it
 * opens the item. That makes the box a card, whatever it is made of.
 */
function coveredBy({ item, rect }: Target, targets: readonly Target[]): Element | null {
  if (!item.matches("a[href]") || getComputedStyle(item).position !== "absolute") {
    return null;
  }
  const box = [...ancestors(item)]
    .slice(0, MAX_COVERED)
    .find((parent) => similarity(toRect(parent.getBoundingClientRect()), rect) > 0.9);
  const hasOthers = targets.some(
    (other) =>
      other.item !== item &&
      box !== undefined &&
      containsDeep(box, other.item) &&
      !containsDeep(item, other.item),
  );
  return box && hasOthers ? box : null;
}

/** Whether a link leads to the page it is on. */
function leadsHere(link: Element): boolean {
  return (
    link instanceof HTMLAnchorElement &&
    link.origin === location.origin &&
    link.pathname === location.pathname &&
    link.search === location.search
  );
}

/** Every stop among some targets. Between them they hold every target, so none is out of reach. */
export function findCards(targets: readonly Target[]): Card[] {
  const groups = new Map<Element, Target[]>();
  const small: Target[] = [];
  const families: Families = new Map();
  const cards: Card[] = [];
  const covers = new Map(
    targets.flatMap((target) => {
      const box = coveredBy(target, targets);
      return box ? [[target.item, box] as const] : [];
    }),
  );
  const boxes = [...covers].flatMap(([link, box]) => (leadsHere(link) ? [] : [box]));
  for (const target of targets) {
    const { item } = target;
    // Where it leads is where we are, so it is only in the way of what is under it.
    if (openedPost(item) === item || (covers.has(item) && leadsHere(item))) {
      continue;
    }
    const element =
      cardAround(item, families) ?? boxes.find((box) => containsDeep(box, item)) ?? null;
    if (element) {
      groups.set(element, [...(groups.get(element) ?? []), target]);
    } else if (standsAlone(target)) {
      cards.push(standalone(target));
    } else {
      small.push(target);
    }
  }
  // Small links that are in no card trail after one, or make up a stretch of text.
  const blocks = new Map<Element, Target[]>();
  for (const target of small) {
    const block = blockAround(target.item);
    const row = [block, parentOf(block), parentOf(parentOf(block) ?? block)].find(
      (candidate) => candidate !== null && cardAbove(candidate, groups) !== null,
    );
    const above = row && cardAbove(row, groups);
    if (row && above) {
      tails.set(above, [...new Set([...(tails.get(above) ?? []), row])]);
      groups.get(above)?.push(target);
    } else {
      blocks.set(block, [...(blocks.get(block) ?? []), target]);
    }
  }
  for (const [element, members] of blocks) {
    const [first] = members;
    if (!first || !isProse(element, members)) {
      cards.push(...members.map(standalone));
    } else {
      const rect = toRect(element.getBoundingClientRect());
      cards.push({ element, rect, main: first, holds: "text" });
    }
  }
  for (const [element, members] of groups) {
    const rect = cardRect(element);
    const own = members.filter(({ item }) => containsDeep(element, item));
    const main = mainOf(element, rect, own.length > 0 ? own : members);
    if (!main) {
      continue;
    }
    // A linked heading says that the box is an item, whatever else is in it.
    const isText =
      !main.item.matches(HEADING_LINK) &&
      area(rect) > innerWidth * innerHeight * TEXT_BOX.screen &&
      area(main.rect) < area(rect) * TEXT_BOX.main;
    if (isText) {
      cards.push(...members.map(standalone));
    } else {
      cards.push({ element, rect: area(rect) > 0 ? rect : main.rect, main });
    }
  }
  // Enforce a flat, non-nested set of top-level stops:
  // 1. Loose wrappers (such as a focusable feed) yield to the cards inside them.
  // 2. A card that mostly consists of multiple inner cards is a container (such as a shelf), not a card.
  // 3. Any remaining card inside another card (such as a quoted post or toolbar buttons) is reached
  //    by looking inside the outer card, never as a competing top-level stop.
  const around = holdersAmong(cards);
  const inner = new Map<Card, Card[]>();
  for (const [card, holders] of around) {
    for (const holder of holders) {
      inner.set(holder, [...(inner.get(holder) ?? []), card]);
    }
  }
  const isContainer = (card: Card): boolean => {
    const held = inner.get(card) ?? [];
    if (held.length === 0 || card.isLoose) {
      return held.length > 0;
    }
    const heldCards = held.filter((other) => !other.isLoose && !other.holds);
    const filled = heldCards.reduce((sum, other) => sum + area(other.rect), 0);
    return heldCards.length >= 2 && filled > area(card.rect) * LIST_SHARE;
  };
  const kept = new Set(cards.filter((card) => !isContainer(card)));
  const stops = [...kept].filter((card) => !around.get(card)?.some((holder) => kept.has(holder)));
  // What else was in such a container is on its own now. The heading of a shelf is passed over, since
  // it would come between two rows of cards every time.
  const loose = cards
    .filter((card) => !kept.has(card) && !card.isLoose)
    .flatMap(({ element }) => groups.get(element) ?? [])
    .filter(
      ({ item }) =>
        !item.matches(HEADING_LINK) && !stops.some(({ element }) => cardHolds(element, item)),
    );
  return gather([...stops, ...loose.map(standalone)], targets);
}

/** For each card, the others it is inside of. */
function holdersAmong(cards: readonly Card[]): Map<Card, Card[]> {
  const byElement = new Map(cards.map((card) => [card.element, card]));
  const around = new Map<Element, Card[]>();
  const holdersOf = (element: Element): Card[] => {
    const known = around.get(element);
    if (known) {
      return known;
    }
    const parent = parentOf(element);
    const own = parent && byElement.get(parent);
    const above = parent ? holdersOf(parent) : [];
    const holders = own ? [...above, own] : above;
    around.set(element, holders);
    return holders;
  };
  return new Map(cards.map((card) => [card, holdersOf(card.element)]));
}

/** Around the content rather than part of it. */
const FRAME =
  "nav, header, footer, aside, [role=navigation], [role=banner], [role=contentinfo], [role=complementary], [role=search]";

/** In a post that is open, what it was opened for: its video, its picture, its words. */
function openedStart(stops: readonly Card[]): Card | undefined {
  const parts = stops.filter(({ element }) => openedPost(element) !== null);
  return (
    parts.find(({ main: { player, plays } }) => player ?? plays) ??
    parts.find(
      ({ rect, main: { item } }) =>
        item.matches("a[href]") && area(rect) > innerWidth * innerHeight * PAIR_SCREEN_SHARE,
    ) ??
    parts.find(({ holds }) => holds === "text") ??
    parts.find(({ holds }) => holds)
  );
}

/** Where to start on a page: the first item of its content, the same on every visit. */
export function firstStop(stops: readonly Card[], main: Element | null): Card | undefined {
  const flowing = stops.filter(({ main: { pinned } }) => !pinned);
  const ordered = (flowing.length > 0 ? flowing : stops).toSorted(
    (a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left,
  );
  const inContent = ordered.filter(({ element }) => {
    const frame = closest(element, FRAME);
    return main ? containsDeep(main, element) && !(frame && containsDeep(main, frame)) : !frame;
  });
  const named = inContent.filter(({ main: { item, player } }) => player ?? nameOf(item) !== "");
  const items = named.filter(({ isLoose, holds }) => !isLoose && !holds);
  // The content is what the page has most of. A sidebar may start higher up, but it is smaller.
  const families = new Map<string, Card[]>();
  for (const item of items) {
    const look = looks(item.element);
    families.set(look, [...(families.get(look) ?? []), item]);
  }
  const weight = (family: readonly Card[]): number =>
    family.length * family.reduce((sum, { rect }) => sum + area(rect), 0);
  const [content] = [...families.values()].toSorted((a, b) => weight(b) - weight(a));
  const contentStart = content && content.length > 1 ? content[0] : undefined;
  return (
    openedStart(named) ??
    named.find(({ main: { player } }) => player) ??
    (contentStart && contentStart.rect.top < innerHeight * 0.7 ? contentStart : undefined) ??
    named[0] ??
    inContent[0] ??
    ordered[0]
  );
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
