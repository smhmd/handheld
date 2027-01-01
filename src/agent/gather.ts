import { unite } from "../nav/layout.ts";
import { area, type Rect, toRect } from "../shared/geometry.ts";
import { type Card } from "./cards.ts";
import { type Target, WIDGET } from "./collect.ts";
import { ancestors, closest, containsDeep, nameOf, POST } from "./dom.ts";

/**
 * Stops that belong together. Moving through a row of small buttons one by one, on the way to
 * something else, is tedious, so the row is one stop that A goes into.
 */

const LEAST = 3;
/** Part of the members may be something else, such as a link among buttons. */
const BUTTON_SHARE = 0.75;
/** What acts on something shows it with an icon. Words alone are choices, such as filters. */
const ICON_SHARE = 0.5;
const MAX_HEIGHT = 60;
const MAX_WIDTH = 260;
/** Space between neighbours in a row, and between its rows. */
const CLOSE = 48;
const MAX_ROWS = 3;
/** More members than this, and going in to look for one is no better than walking past them. */
const MOST = 16;

const BUTTON = "button, [role=button], summary, input[type=button], input[type=submit]";
/** Rows that people choose from directly, or fill in one after the other. */
const NOT_ACTIONS =
  "nav, form, dialog, [role=navigation], [role=banner], [role=search], [role=tablist], [role=dialog], [role=alertdialog], [role=menu], [role=menubar], [role=listbox], [role=radiogroup], [role=grid]";
const CHOICE = "[role=tab], [role=radio], [role=option], [aria-selected], [aria-current]";
const PAGE = /^(\d+|(previous|next|first|last)\b.*|(go to )?page\b.*)$/i;
/** A bar across the top of the page is its header, whatever it is made of. */
const HEADER = { bottom: 130, width: 0.6 };

const MORE =
  /^(\.{3}|…)?\s*((show|read|see|view|load)\s+)?(more|full (text|description))\s*(\.{3}|…)?$/i;
/** Fewer letters than this is a label, not something to read on in. */
const LEAST_TEXT = 60;
/** A box this much larger than its text holds other things too. */
const MOST_AROUND_TEXT = 2;

const lengthOf = (element: Element): number =>
  (element.textContent ?? "").replaceAll(/\s+/g, " ").trim().length;

const heightOf = ({ rect }: Card): number => rect.bottom - rect.top;

/** Whether a stop is no more than one small control. */
function isSmall({ element, rect, main, isLoose }: Card): boolean {
  return (
    main.player === undefined &&
    main.plays !== true &&
    rect.bottom - rect.top <= MAX_HEIGHT &&
    rect.right - rect.left <= MAX_WIDTH &&
    (isLoose === true || element.querySelectorAll(WIDGET).length <= 1)
  );
}

function hasIcon(element: Element): boolean {
  const text = element.textContent?.trim() ?? "";
  return text.length < 3 || element.querySelector("svg, img, i, [class*=icon i]") !== null;
}

function isHeader(element: Element): boolean {
  const header = closest(element, "header");
  const { bottom, width } = element.getBoundingClientRect();
  return (
    (header !== null && closest(header, "main, article, section") === null) ||
    (bottom + scrollY < HEADER.bottom && width > innerWidth * HEADER.width)
  );
}

/** How many rows some boxes make, or null if they are not close together. */
function rowsOf(rects: readonly Rect[]): number | null {
  const rows: Rect[] = [];
  for (const rect of rects.toSorted((a, b) => a.top - b.top || a.left - b.left)) {
    const row = rows.find(({ top, bottom }) => rect.top < bottom - 4 && rect.bottom > top + 4);
    if (!row) {
      if (rows.length > 0 && !rows.some(({ bottom }) => rect.top - bottom < CLOSE)) {
        return null;
      }
      rows.push({ ...rect });
      continue;
    }
    if (rect.left - row.right > CLOSE || row.left - rect.right > CLOSE) {
      return null;
    }
    row.left = Math.min(row.left, rect.left);
    row.right = Math.max(row.right, rect.right);
  }
  return rows.length;
}

/** Whether everything in a container is one set of actions on something else. */
function isActions(container: Element, members: readonly Card[]): boolean {
  if (
    members.length < LEAST ||
    members.length > MOST ||
    !members.every(isSmall) ||
    members.some(({ main }) => main.pinned) ||
    closest(container, NOT_ACTIONS) !== null ||
    isHeader(container)
  ) {
    return false;
  }
  const items = members.map(({ main }) => main.item);
  const count = (matches: (item: Element) => boolean): number => items.filter(matches).length;
  const heights = members.map(heightOf);
  const rows = rowsOf(members.map(({ rect }) => rect));
  return (
    count((item) => item.matches(BUTTON)) >= items.length * BUTTON_SHARE &&
    count((item) => item.matches(CHOICE)) === 0 &&
    // One that can be on is an action, such as a like. All of them are filters.
    count((item) => item.hasAttribute("aria-pressed")) < items.length &&
    count((item) => PAGE.test(nameOf(item))) < 2 &&
    Math.max(...heights) <= Math.min(...heights) * 1.8 &&
    rows !== null &&
    // Buttons under each other are a list.
    rows <= Math.min(MAX_ROWS, items.length / 2) &&
    (container.matches("[role=toolbar], [role=group]") ||
      count(hasIcon) >= items.length * ICON_SHARE)
  );
}

function actionsAmong(stops: readonly Card[]): Card[] {
  const held = new Map<Element, Card[]>();
  for (const stop of stops) {
    for (const parent of ancestors(stop.element)) {
      if (parent === document.body) {
        break;
      }
      const members = held.get(parent);
      if (members) {
        members.push(stop);
      } else {
        held.set(parent, [stop]);
      }
    }
  }
  const found = [...held].filter(([container, members]) => isActions(container, members));
  const containers = new Set(found.map(([container]) => container));
  return found.flatMap(([container, members]) => {
    const [first] = members;
    const isOutermost = ![...ancestors(container)].some((parent) => containers.has(parent));
    if (!first || !isOutermost) {
      return [];
    }
    // The closest box around them. Those further out can be much wider.
    const element =
      found.findLast(
        ([inner, some]) =>
          some.length === members.length && some[0] === first && containsDeep(container, inner),
      )?.[0] ?? container;
    outlines.set(
      element,
      members.map((member) => member.element),
    );
    const rect = unite(members.map((member) => member.rect));
    return [{ element, rect, main: first.main, holds: "actions" as const }];
  });
}

/**
 * What to draw the ring around for a row of actions: its buttons. What holds them can be much wider,
 * and a ring around empty space looks like a mistake.
 */
const outlines = new WeakMap<Element, Element[]>();

export function outlineOf(row: Element): Element[] | null {
  const members = outlines.get(row)?.filter((member) => member.isConnected);
  return members && members.length > 0 ? members : null;
}

/** Whether a control shows the rest of the text it is in. */
export function opensText({ item }: Pick<Target, "item">): boolean {
  return (
    item.matches(BUTTON) &&
    !item.matches("[aria-expanded=true], [aria-haspopup]:not([aria-haspopup=false])") &&
    MORE.test(nameOf(item))
  );
}

/** The text a control shows the rest of. */
function textAround({ item }: Target, stops: readonly Card[]): Element | null {
  for (const box of ancestors(item)) {
    if (box === document.body || box.matches("main, [role=main]")) {
      return null;
    }
    const rect = toRect(box.getBoundingClientRect());
    if (rect.bottom - rect.top > innerHeight * 0.7) {
      return null;
    }
    const inside = stops.filter(({ element }) => element !== box && containsDeep(box, element));
    if (inside.some((stop) => (!stop.isLoose && !stop.holds) || stop.main.player)) {
      return null;
    }
    const inControls = inside
      .filter(({ holds }) => !holds)
      .reduce((sum, { element }) => sum + lengthOf(element), 0);
    if (area(rect) > 0 && lengthOf(box) - inControls >= LEAST_TEXT) {
      return inside.filter(({ main }) => opensText(main)).length === 1 ? box : null;
    }
  }
  return null;
}

/**
 * The box a text is drawn in, with the line of small links that often comes above or below it, such
 * as a date, a place or tags.
 */
function wholeBox(text: Element, stops: readonly Card[]): Element {
  let whole = text;
  for (const box of ancestors(text)) {
    const [own, rect] = [text, box].map((element) => toRect(element.getBoundingClientRect()));
    if (
      !own ||
      !rect ||
      box === document.body ||
      box.matches("main, [role=main], article") ||
      area(rect) > area(own) * MOST_AROUND_TEXT ||
      stops.some(
        (stop) =>
          containsDeep(box, stop.element) &&
          !containsDeep(text, stop.element) &&
          !(isSmall(stop) && stop.main.item.matches("a[href]")),
      )
    ) {
      break;
    }
    whole = box;
  }
  return whole;
}

/** The stops as people see them: rows of actions and texts that open up are one each. */
export function gather(stops: readonly Card[], targets: readonly Target[]): Card[] {
  const texts = targets.filter(opensText).flatMap((main): Card[] => {
    const stop = stops.find(({ element }) => containsDeep(element, main.item));
    const text = !stop
      ? null
      : stop.isLoose
        ? textAround(main, stops)
        : stop.holds === "text" || opensText(stop.main)
          ? stop.element
          : null;
    const element = text && wholeBox(text, stops);
    return element ? [{ element, rect: toRect(element.getBoundingClientRect()), main }] : [];
  });
  const without = (some: readonly Card[], gathered: readonly Card[]): Card[] =>
    gathered.length === 0
      ? [...some]
      : some.filter(
          ({ element }) => !gathered.some((whole) => containsDeep(whole.element, element)),
        );
  const rest = without(stops, texts);
  const actions = actionsAmong(rest);
  return [...without(rest, actions), ...texts, ...actions];
}

/** The post this is in, if it is the one the page is showing: opening it again would do nothing. */
export function openedPost(element: Element): Element | null {
  const post = closest(element, POST);
  return post && location.pathname !== "/" && linksHere(post) ? post : null;
}

function linksHere(post: Element): boolean {
  return [...post.querySelectorAll("a[href]:has(time)")].some(
    (link) =>
      link instanceof HTMLAnchorElement &&
      link.origin === location.origin &&
      link.pathname === location.pathname &&
      closest(link, POST) === post,
  );
}
