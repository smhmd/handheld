import {
  area,
  center,
  gap,
  intersection,
  similarity,
  toRect,
  type Candidate,
  type Rect,
} from "../shared/geometry.ts";
import {
  allRoots,
  ancestors,
  childrenOf,
  closest,
  containsDeep,
  hit,
  HOST_TAG,
  isVisible,
  nameOf,
  parentOf,
  queryAll,
  postAround,
} from "./dom.ts";
import { findPlayers, type Player } from "./player.ts";
import { pinnedAncestor } from "./scroll.ts";

const WIDGET_ROLES = [
  "button",
  "link",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "tab",
  "option",
  "checkbox",
  "radio",
  "switch",
  "slider",
  "spinbutton",
  "combobox",
  "textbox",
  "searchbox",
  "treeitem",
];

const NATIVE = "a[href], button, input:not([type=hidden]), select, textarea, summary";
export const WIDGET = [NATIVE, ...WIDGET_ROLES.map((role) => `[role=${role}]`)].join(", ");
const INTERACTIVE = `${WIDGET}, [tabindex]:not([tabindex^="-"]), [contenteditable=""], [contenteditable=true], [onclick], iframe`;

/** Stopping on every advert would make a feed tedious. The cursor can still click them. */
const ADVERT =
  "iframe[id^=google_ads], iframe[src*=doubleclick], iframe[src*=googlesyndication], iframe[aria-label=Advertisement i], iframe[title*=advert i], iframe[title='3rd party ad content' i], iframe[name^=google_ads]";

const MIN_SIZE = 5;
const MIN_FRAME = 60;
/** Links this close together with the same address are one card. */
const CARD_GAP = 90;

export interface Target extends Candidate<Element> {
  pinned: boolean;
  player?: Player;
  /** A button that starts a video. It covers the whole picture, as clicking there would. */
  plays?: boolean;
  /** Smaller links to the same thing, for when this one is covered. */
  twins?: Target[];
}

/** Custom checkboxes hide the real input, so its label stands in for it. */
export function boxOf(element: Element): Element {
  if (
    element instanceof HTMLInputElement &&
    (element.type === "checkbox" || element.type === "radio" || element.type === "file")
  ) {
    const { width, height } = element.getBoundingClientRect();
    const label = element.labels?.[0];
    if (label && (width < MIN_SIZE || height < MIN_SIZE || !isVisible(element))) {
      return label;
    }
  }
  return element;
}

export function rectOf(element: Element): Rect {
  const box = boxOf(element);
  const rect = toRect(box.getBoundingClientRect());
  if (area(rect) > 0) {
    return rect;
  }
  // An inline link around a block has no box of its own.
  const child = box.firstElementChild;
  return child ? toRect(child.getBoundingClientRect()) : rect;
}

const PLAY = /^(play|watch)\b(?! (later|list))|abspielen|^lire\b|^reproducir\b|تشغيل/i;
const MIN_PICTURE = { width: 200, height: 110 };

/** The picture a play button sits in the middle of. Before playing, there may be no video at all. */
export function pictureOf(button: Element): Rect | null {
  const own = rectOf(button);
  if (
    area(own) > 140 * 140 ||
    !button.matches("button, [role=button]") ||
    !PLAY.test(nameOf(button))
  ) {
    return null;
  }
  const middle = center(own);
  for (const parent of ancestors(button)) {
    const rect = toRect(parent.getBoundingClientRect());
    const width = rect.right - rect.left;
    const height = rect.bottom - rect.top;
    if (width >= MIN_PICTURE.width && height >= MIN_PICTURE.height) {
      const { x, y } = center(rect);
      const isCentred =
        Math.abs(x - middle.x) < width * 0.15 && Math.abs(y - middle.y) < height * 0.2;
      return isCentred && height < innerHeight * 1.2 ? rect : null;
    }
  }
  return null;
}

function labelOf(element: Element): Element | null {
  const own =
    element instanceof HTMLInputElement || element instanceof HTMLSelectElement
      ? element.labels?.[0]
      : null;
  if (own) {
    return own;
  }
  const [id, more] = element.getAttribute("aria-labelledby")?.split(" ") ?? [];
  const root = element.getRootNode();
  const isLookup = root instanceof Document || root instanceof ShadowRoot;
  return id && !more && isLookup ? root.getElementById(id) : null;
}

/**
 * The area focus covers: a field together with its label when they share a row. A small checkbox at
 * the end of a wide row would otherwise be out of line with its neighbours, and skipped.
 */
export function zoneOf(element: Element): Rect {
  const own = pictureOf(element) ?? rectOf(element);
  const label = labelOf(element);
  if (!label || !isVisible(label)) {
    return own;
  }
  const beside = toRect(label.getBoundingClientRect());
  const shared = Math.min(own.bottom, beside.bottom) - Math.max(own.top, beside.top);
  const lower = Math.min(own.bottom - own.top, beside.bottom - beside.top);
  return shared < lower / 2
    ? own
    : {
        left: Math.min(own.left, beside.left),
        top: Math.min(own.top, beside.top),
        right: Math.max(own.right, beside.right),
        bottom: Math.max(own.bottom, beside.bottom),
      };
}

/** Screen-reader-only links (like "Skip to main content") are clipped away until focused. */
function isVisuallyHidden(element: Element): boolean {
  if (element instanceof HTMLInputElement) {
    return false;
  }
  const { clipPath, clip } = getComputedStyle(element);
  return (
    clipPath === "inset(50%)" ||
    clip === "rect(0px, 0px, 0px, 0px)" ||
    clip === "rect(1px, 1px, 1px, 1px)"
  );
}

function isUsable(element: Element, faded: boolean): boolean {
  return (
    !element.matches(`:disabled, [aria-disabled=true], [aria-hidden=true], ${ADVERT}`) &&
    element.closest(`[inert], ${HOST_TAG}`) === null &&
    !isVisuallyHidden(element) &&
    (faded ? element.checkVisibility({ visibilityProperty: true }) : isVisible(boxOf(element)))
  );
}

interface PointerArea {
  /** The outermost element with the cursor, which is what would be pressed. */
  control: Element;
  rect: Rect;
}

/** What an element takes over from the one around it. */
interface Above {
  /** The nearest element with a box. */
  box: Element;
  /** The outermost element of an unbroken run with the pointer cursor. */
  control: Element | null;
  /** Whether that control is more than a screen away. */
  isFar: boolean;
  /** Whether a control found some other way already accounts for what is in here. */
  covers: boolean;
}

/** Whether a rect touches the screen, or comes within so many screens of it. */
function isWithin({ left, top, right, bottom }: Rect, screens: number): boolean {
  return (
    bottom > -innerHeight * screens &&
    top < innerHeight * (1 + screens) &&
    right > -innerWidth * screens &&
    left < innerWidth * (1 + screens)
  );
}

/**
 * Where on the page a control could be found by its cursor. Reads the style of every element, which
 * on pages with many layers is still far quicker than asking what is at hundreds of points.
 */
function pointerAreas(taken: ReadonlySet<Element>): PointerArea[] {
  // Up to date with the page, for `childrenOf`.
  allRoots();
  const holders = new Set<Element>();
  for (const element of taken) {
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (holders.has(parent)) {
        break;
      }
      holders.add(parent);
    }
  }
  const areas: PointerArea[] = [];
  const visit = (element: Element, above: Above): void => {
    const style = getComputedStyle(element);
    const isPointer = style.cursor === "pointer";
    const children = childrenOf(element);
    if (!isPointer && children.length === 0) {
      return;
    }
    const { display } = style;
    if (display === "none") {
      return;
    }
    const isTaken = taken.has(element);
    const isCovered = above.covers || isTaken;
    // Without a box of its own, its text is somewhere in its parent's.
    const box = display === "contents" ? above.box : element;
    let control: Element | null = null;
    let { isFar } = above;
    if (isPointer) {
      control = above.control ?? element;
      const isCandidate =
        !isCovered &&
        control !== document.body &&
        control !== document.documentElement &&
        !holders.has(control);
      isFar &&= above.control !== null && style.position !== "fixed";
      if (isCandidate && !isFar) {
        const rect = toRect(box.getBoundingClientRect());
        if (isWithin(rect, 0)) {
          areas.push({ control, rect });
        } else if (control === element) {
          // What is in a control this far off is not on screen either, and need not be measured.
          isFar = area(rect) > 0 && !isWithin(rect, 1);
        }
      }
    }
    const next = { box, control, isFar, covers: isTaken || (isPointer && isCovered) };
    for (const child of children) {
      visit(child, next);
    }
  };
  const root = document.documentElement;
  visit(root, { box: root, control: null, isFar: false, covers: false });
  return areas;
}

/** Once a row of samples has taken this long, finding out which of them matter is quicker. */
const SLOW_ROW_MS = 2;

/** Script-only buttons give themselves away by their cursor. Sampled, so the cost has a ceiling. */
function clickableBySight(taken: Set<Element>): Element[] {
  const found = new Set<Element>();
  const columns = 24;
  const rows = 16;
  let areas: PointerArea[] | null = null;
  for (let row = 0; row < rows; row += 1) {
    const started = performance.now();
    for (let column = 0; column < columns; column += 1) {
      if (!areas && performance.now() - started > SLOW_ROW_MS) {
        areas = pointerAreas(taken);
      }
      const x = ((column + 0.5) / columns) * innerWidth;
      const y = ((row + 0.5) / rows) * innerHeight;
      const isWorthAsking =
        !areas ||
        areas.some(
          ({ control, rect }) =>
            x >= rect.left &&
            x <= rect.right &&
            y >= rect.top &&
            y <= rect.bottom &&
            !found.has(control),
        );
      const element = isWorthAsking ? hit(x, y) : null;
      if (!element || getComputedStyle(element).cursor !== "pointer") {
        continue;
      }
      // The cursor is inherited: the outermost element that has it is the control.
      let control = element;
      let covered = taken.has(control);
      for (const parent of ancestors(element)) {
        covered ||= taken.has(parent);
        if (covered || getComputedStyle(parent).cursor !== "pointer") {
          break;
        }
        control = parent;
      }
      if (!covered && control !== document.body && control !== document.documentElement) {
        found.add(control);
      }
    }
  }
  const labelled = [...found].filter((element) => !(element instanceof HTMLLabelElement));
  // If there are real controls inside, those are the targets.
  return labelled.filter((element) => ![...taken].some((other) => element.contains(other)));
}

/** A thumbnail may still carry a little text, such as a video's length. */
function isPicture(link: Element): boolean {
  const text = link.textContent?.trim() ?? "";
  return text === "" || (text.length < 12 && link.querySelector("img, picture, canvas") !== null);
}

/** One target per card: a thumbnail and a headline with the same address do the same thing. */
export function mergeSameLinks<T extends Candidate<Element> & { twins?: T[] }>(
  targets: readonly T[],
): T[] {
  const byAddress = new Map<string, T[]>();
  const dropped = new Set<T>();
  for (const target of targets) {
    const link = target.item;
    if (!(link instanceof HTMLAnchorElement) || link.getAttribute("href")?.startsWith("#")) {
      continue;
    }
    const kept = byAddress.get(link.href) ?? [];
    const name = nameOf(link);
    const twin = kept.find((other) => {
      const otherName = nameOf(other.item);
      // Two different names are two things, even when both lead to the same place.
      const sameThing = name === "" || otherName === "" || isPicture(link) || isPicture(other.item);
      return (sameThing || name === otherName) && gap(other.rect, target.rect) < CARD_GAP;
    });
    if (!twin) {
      byAddress.set(link.href, [...kept, target]);
    } else if (area(target.rect) > area(twin.rect)) {
      dropped.add(twin);
      target.twins = [twin, ...(twin.twins ?? [])];
      byAddress.set(link.href, [...kept.filter((other) => other !== twin), target]);
    } else {
      dropped.add(target);
      twin.twins = [...(twin.twins ?? []), target];
    }
  }
  return targets.filter((target) => !dropped.has(target));
}

export interface Scope {
  /** Only look inside this element. */
  root?: Element | null;
  /** The page is behind an overlay, so only things on the overlay count. */
  pinnedOnly?: boolean;
  /** Look among a player's controls, even faded out. Focusing one brings them back. */
  controls?: boolean;
  /** Include targets this many screens beyond the edges. */
  reach?: number;
}

export function collect({
  root,
  pinnedOnly = false,
  controls = false,
  reach = 1.2,
}: Scope = {}): Target[] {
  const limits: Rect = {
    left: -innerWidth * reach,
    right: innerWidth * (1 + reach),
    top: -innerHeight * reach,
    bottom: innerHeight * (1 + reach),
  };
  // Among a player's own controls, the player is no longer one thing.
  const players = controls
    ? []
    : findPlayers().filter(({ container }) => !root || containsDeep(root, container));
  const nearby = new Map<Element, Rect>();
  for (const element of queryAll(INTERACTIVE)) {
    const rect = rectOf(element);
    const min = element instanceof HTMLIFrameElement ? MIN_FRAME : MIN_SIZE;
    if (
      rect.right - rect.left >= min &&
      rect.bottom - rect.top >= min &&
      rect.bottom > limits.top &&
      rect.top < limits.bottom &&
      rect.right > limits.left &&
      rect.left < limits.right &&
      (!root || containsDeep(root, element)) &&
      isUsable(element, controls)
    ) {
      nearby.set(element, rect);
    }
  }
  for (const element of clickableBySight(new Set(nearby.keys()))) {
    if ((!root || containsDeep(root, element)) && isUsable(element, controls)) {
      nearby.set(element, rectOf(element));
    }
  }

  const redundant = new Set<Element>();
  for (const [element, rect] of nearby) {
    if (
      players.some(
        (player) =>
          containsDeep(player.container, element) ||
          // A focusable wrapper just around it, which would be the same stop twice.
          // Links (such as a quoted post containing a video) have their own destination and stay.
          (!element.matches("a[href], [role=link]") &&
            containsDeep(element, player.container) &&
            similarity(rect, player.rect) > 0.8),
      )
    ) {
      redundant.add(element);
      continue;
    }
    for (let parent = parentOf(element); parent; parent = parentOf(parent)) {
      const outer = nearby.get(parent);
      if (!outer) {
        continue;
      }
      if (similarity(outer, rect) > 0.8) {
        // Two elements for one thing: a native control beats a custom role wrapper around or inside it.
        const innerWins =
          element.matches(NATIVE) || (!parent.matches(NATIVE) && element.matches(WIDGET));
        redundant.add(innerWins ? parent : element);
      } else if (
        !parent.matches(WIDGET) &&
        area(outer) > innerWidth * innerHeight * 0.5 &&
        postAround(parent) !== parent
      ) {
        // A focusable region around content, not something to press.
        redundant.add(parent);
      }
    }
  }

  const known = new Map<Element, Element | null>();
  const targets: Target[] = [];
  for (const item of nearby.keys()) {
    if (!redundant.has(item)) {
      const picture = pictureOf(item);
      targets.push({
        item,
        rect: picture ?? zoneOf(item),
        pinned: pinnedAncestor(item, known) !== null,
        ...(picture ? { plays: true } : {}),
      });
    }
  }
  for (const player of players) {
    const pinned = pinnedAncestor(player.video, known) !== null;
    targets.push({ item: player.video, rect: player.rect, pinned, player });
  }
  return mergeSameLinks(targets).filter((target) => target.pinned || !pinnedOnly);
}

/** Whether a click there would reach the target, or something is covering it. */
export function isReachable({ item, rect, player }: Target): boolean {
  const own = player ? rect : rectOf(item);
  const shown = intersection(own, { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
  if (area(shown) === 0) {
    return false;
  }
  const box = player?.container ?? boxOf(item);
  const { x, y } = center(shown);
  const width = shown.right - shown.left;
  const height = shown.bottom - shown.top;
  const points = [
    [x, y],
    [shown.left + width * 0.15, shown.top + height * 0.2],
    [shown.right - width * 0.15, shown.bottom - height * 0.2],
    [shown.left + Math.min(8, width / 2), y],
  ] as const;
  return points.some(([px, py]) => {
    const top = hit(px, py);
    if (!top) {
      return false;
    }
    if (containsDeep(box, top) || containsDeep(top, box)) {
      return true;
    }
    // A decorative ripple or overlay laid over a control inside a shared ancestor.
    if (!top.matches(WIDGET) && similarity(toRect(top.getBoundingClientRect()), own) > 0.7) {
      for (let p = parentOf(top), steps = 0; p && steps < 4; p = parentOf(p), steps += 1) {
        if (containsDeep(p, box)) {
          return true;
        }
      }
    }
    return false;
  });
}

/**
 * The element to dispatch a click on when activating `focus` at `point`: prefers the innermost
 * hit element inside `focus` (for pages that inspect `event.target`), unless that point lands on
 * a nested video or another interactive widget inside `focus`.
 */
export function clickTargetFor(focus: Element, point: { x: number; y: number }): Element {
  if (!focus.matches(WIDGET)) {
    return focus;
  }
  const inner = hit(point.x, point.y);
  if (
    inner &&
    containsDeep(focus, inner) &&
    !inner.closest("video") &&
    closest(inner, WIDGET) === focus
  ) {
    return inner;
  }
  return focus;
}

/** The target, or a twin of it, that a click would reach now. */
export function reachable(target: Target): Target | undefined {
  return [target, ...(target.twins ?? [])].find((option) => isReachable(option));
}

/** Whether a scroll container that cannot be scrolled hides the target, as in a paged carousel. */
export function isClipped({ item, rect }: Target): boolean {
  // Once something can scroll to it, what lies further out clips the scroller and not the target.
  let isReachedX = false;
  let isReachedY = false;
  for (const parent of ancestors(item)) {
    if (parent === document.body || parent === document.documentElement) {
      return false;
    }
    const { overflowX, overflowY, position } = getComputedStyle(parent);
    if (position === "fixed") {
      return false;
    }
    if (overflowX === "visible" && overflowY === "visible") {
      continue;
    }
    const box = toRect(parent.getBoundingClientRect());
    const { x, y } = center(rect);
    const hides = (overflow: string): boolean => overflow === "hidden" || overflow === "clip";
    const scrolls = (overflow: string): boolean => overflow === "auto" || overflow === "scroll";
    if (
      (!isReachedX && (x < box.left || x > box.right) && hides(overflowX)) ||
      (!isReachedY && (y < box.top || y > box.bottom) && hides(overflowY))
    ) {
      return true;
    }
    isReachedX ||= scrolls(overflowX) && parent.scrollWidth > parent.clientWidth;
    isReachedY ||= scrolls(overflowY) && parent.scrollHeight > parent.clientHeight;
  }
  return false;
}
