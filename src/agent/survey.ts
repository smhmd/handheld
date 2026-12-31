import { repair } from "../nav/check.ts";
import { buildMap, type Group, type NavMap, type Region } from "../nav/map.ts";
import { isCovered, type Shift } from "../nav/move.ts";
import { type Rect, toRect } from "../shared/geometry.ts";
import { type Card, findCards } from "./cards.ts";
import { collect, type Target } from "./collect.ts";
import {
  allRoots,
  ancestors,
  containsDeep,
  forgetRoots,
  HOST_TAG,
  parentOf,
  viewport,
} from "./dom.ts";
import { openModal, openPopup, isPageCovered } from "./overlays.ts";
import { findPanels, isKnownPanel } from "./panels.ts";
import { HOVER_ATTRIBUTE } from "./pointer.ts";
import {
  canPageScroll,
  isPageScroller,
  isStuckToScreen,
  pageScroll,
  scrollsAlong,
} from "./scroll.ts";

/** How many screens past the edges are surveyed. */
const REACH = 2;
/** How far a page can scroll before what comes next might not have been surveyed. */
const SLACK = 0.9;
/** Off by more than this, a box is not where the survey says. */
const DRIFT = 3;

/** Some stops and the way they are laid out. */
export interface Chart {
  stops: Card[];
  map: NavMap;
  /** Which stop an element is, by its card and by its main target. */
  indexOf: Map<Element, number>;
}

/** Everything about the page a press needs, read in one go and good until something changes. */
export interface Survey extends Chart {
  /** What has the page's attention, if not all of it. */
  scope: Element | null;
  targets: Target[];
  /** How many presses the check had to redirect. Null until it has run. */
  repairs: number | null;
}

/** What makes a part of the page move by itself. */
interface Anchor {
  element: Element;
  region: Region;
  /** The one it is in, and moves along with. */
  outer: Region | null;
  /** How far it was scrolled. */
  left: number;
  top: number;
}

/** Something that goes along with the page at times and stays at others. */
interface Sticky {
  element: Element;
  box: Rect;
}

export type Goal = (scroller: Element) => { x: number; y: number };

/** Where focus last was in each container, for coming back to it. */
const lastIn = new WeakMap<Element, Element>();

const WATCHED: MutationObserverInit = {
  subtree: true,
  childList: true,
  attributes: true,
};
/** What can change the look of a page without changing its elements. */
const EVENTS = ["toggle", "fullscreenchange", "change", "input", "load", "transitionend"];

/** Keeps a survey of the page, and takes a new one when it no longer holds. */
export class Surveyor {
  /** The latest survey, whether or not it still holds. */
  last: Survey | null = null;
  private isStale = true;
  private controls: Element | null = null;
  private popup: Element | null = null;
  private size = "";
  private groups = new Map<Element, Group>();
  private regionsAt = new Map<Element, Region | null>();
  private anchors = new Map<Region, Anchor>();
  private stickies: Sticky[] = [];
  private inner = new Map<Element, Chart>();
  private page = { x: 0, y: 0 };
  private readonly observer = new MutationObserver((records) => this.note(records));

  constructor() {
    for (const type of EVENTS) {
      document.addEventListener(type, () => this.forget(), true);
    }
  }

  /** Something may have changed. The next question is answered by looking again. */
  forget(): void {
    this.isStale = true;
  }

  /** Whether the last survey still holds. */
  private holds(controls: Element | null): boolean {
    this.note(this.observer.takeRecords());
    return (
      !this.isStale &&
      controls === this.controls &&
      openPopup() === this.popup &&
      this.size === `${innerWidth} ${innerHeight}` &&
      !this.hasStrayed() &&
      this.stickies.every(({ element, box }) => {
        const now = element.getBoundingClientRect();
        const { x, y } = this.shiftOf(this.regionsAt.get(element) ?? null);
        return Math.abs(now.top - box.top - y) + Math.abs(now.left - box.left - x) <= DRIFT;
      })
    );
  }

  private hasStrayed(): boolean {
    return [null, ...this.anchors.keys()].some((region) => {
      const { x, y } = this.shiftOf(region);
      return Math.abs(y) > innerHeight * SLACK || Math.abs(x) > innerWidth * SLACK;
    });
  }

  private note(records: readonly MutationRecord[]): void {
    const isOurs = ({ type, attributeName, target, addedNodes, removedNodes }: MutationRecord) =>
      type === "attributes"
        ? attributeName === HOVER_ATTRIBUTE
        : target === document.documentElement &&
          [...addedNodes, ...removedNodes].every(
            (node) => node.nodeName.toLowerCase() === HOST_TAG,
          );
    if (!this.isStale && !records.every(isOurs)) {
      this.isStale = true;
      // One change is all there is to know until the next survey.
      this.observer.disconnect();
    }
  }

  /** The survey, taken again if need be. */
  current(controls: Element | null): Survey {
    return this.last && this.holds(controls) ? this.last : this.take(controls);
  }

  private take(controls: Element | null): Survey {
    if (this.isStale) {
      forgetRoots();
    }
    this.observer.disconnect();
    for (const root of allRoots()) {
      this.observer.observe(root, WATCHED);
    }
    this.isStale = false;
    this.controls = controls;
    this.popup = openPopup();
    this.size = `${innerWidth} ${innerHeight}`;
    this.groups = new Map();
    this.regionsAt = new Map();
    this.anchors = new Map();
    this.stickies = [];
    this.inner = new Map();
    this.page = pageScroll();
    const scope = controls ?? openModal() ?? this.popup;
    const targets = collect({
      root: scope,
      pinnedOnly: !scope && isPageCovered(),
      controls: controls !== null,
      reach: REACH,
    });
    findPanels(controls ? [] : targets);
    const stops = controls ? targets.map(alone) : findCards(targets);
    const chart = this.draw(stops);
    this.last = { ...chart, scope, targets, repairs: null };
    // Nobody waits for this: the map is good enough for the next press without it.
    requestIdleCallback(() => this.check());
    return this.last;
  }

  /** The map of some stops. */
  private draw(stops: Card[]): Chart {
    const outline: Group = { members: [] };
    const groups = new Map<Element, Group>();
    const groupAt = (element: Element | null): Group => {
      if (!element) {
        return outline;
      }
      const known = groups.get(element);
      if (known) {
        return known;
      }
      const group: Group = { members: [] };
      groups.set(element, group);
      const region = this.regionOf(element);
      const parent = parentOf(element);
      if (region && this.anchors.get(region)?.element === element) {
        group.region = region;
      }
      groupAt(parent).members.push(group);
      return group;
    };
    const indexOf = new Map<Element, number>();
    for (const [index, { main }] of stops.entries()) {
      indexOf.set(main.item, index);
    }
    for (const [index, { element }] of stops.entries()) {
      indexOf.set(element, index);
      // A button that floats on its own is a region with nothing else in it.
      const isRegion = this.regionAround(element)?.element === element;
      groupAt(isRegion ? element : parentOf(element)).members.push(index);
    }
    for (const [element, group] of groups) {
      const last = lastIn.get(element);
      const index = last && indexOf.get(last);
      if (index !== undefined) {
        group.last = index;
      }
      this.groups.set(element, group);
    }
    const map = buildMap(
      stops.map(({ rect }) => rect),
      outline,
    );
    return { stops, map, indexOf };
  }

  /** What is inside a card, laid out in the same way. */
  within(card: Element, targets: () => Target[]): Chart {
    const known = this.inner.get(card);
    if (known) {
      return known;
    }
    const chart = this.draw(targets().map(alone));
    if (card !== document.documentElement) {
      repair(chart.map, [...chart.stops.keys()], viewport());
    }
    this.inner.set(card, chart);
    return chart;
  }

  /** Remembers that focus is on a stop now, in everything around it. */
  visit(element: Element): void {
    for (const parent of ancestors(element)) {
      lastIn.set(parent, element);
      const group = this.groups.get(parent);
      const index = this.last?.indexOf.get(element);
      if (group && index !== undefined) {
        group.last = index;
      }
    }
  }

  /** The control that was used last in a row of them, if it is still there. */
  lastWithin(element: Element): Element | null {
    const last = lastIn.get(element);
    return last && last !== element && containsDeep(element, last) ? last : null;
  }

  /** What lies over the page and stays there: bars, buttons in a corner. */
  floating(): Element[] {
    return [...this.anchors.values()].flatMap(({ element, region }) =>
      region.floats ? [element] : [],
    );
  }

  /** The part of the page an element moves with, itself included. */
  private regionOf(element: Element): Region | null {
    const known = this.regionsAt.get(element);
    if (known !== undefined) {
      return known;
    }
    const parent = parentOf(element);
    const outer = parent ? this.regionOf(parent) : null;
    const region = this.regionFrom(element, outer);
    if (region) {
      this.anchors.set(region, {
        element,
        region,
        outer: region.floats ? region : outer,
        left: element.scrollLeft,
        top: element.scrollTop,
      });
    }
    this.regionsAt.set(element, region ?? outer);
    return region ?? outer;
  }

  /** What a box moves with. A list that scrolls moves its items, but stays where it is itself. */
  private regionAround(element: Element): Anchor | null {
    const region = this.regionOf(element);
    const anchor = region && this.anchors.get(region);
    if (anchor?.element === element && !region?.floats) {
      return (anchor.outer && this.anchors.get(anchor.outer)) ?? null;
    }
    return anchor ?? null;
  }

  private regionFrom(element: Element, outer: Region | null): Region | null {
    const style = getComputedStyle(element);
    const { position } = style;
    const box = (): Rect => toRect(element.getBoundingClientRect());
    if (position === "fixed" || position === "sticky") {
      this.stickies.push({ element, box: box() });
    }
    const isFloating =
      isStuckToScreen(element, style) && !(this.page.y === 0 && isTopBar(element, position));
    const scrolls = isPageScroller(element) ? null : scrollsAlong(element, style);
    // Where the page does not scroll, it makes no difference that something would stay.
    const stays = isFloating && !(isKnownPanel(element) && !canPageScroll());
    if (stays) {
      return {
        box: box(),
        floats: true,
        isPanel: isKnownPanel(element),
        ...(scrolls ? { scrolls } : {}),
      };
    }
    if (isKnownPanel(element)) {
      return { box: box(), covers: true, outer, ...(scrolls ? { scrolls } : {}) };
    }
    return scrolls ? { box: box(), scrolls } : null;
  }

  /** How far a region has moved since the survey. With a goal, how far it will have once it rests. */
  private shiftOf(region: Region | null, goal: Goal = scrollOf): Shift {
    const anchor = region && this.anchors.get(region);
    if (!anchor) {
      const { x, y } = pageScroll(goal);
      return { x: this.page.x - x, y: this.page.y - y };
    }
    const at = goal(anchor.element);
    const outer = anchor.outer === region ? { x: 0, y: 0 } : this.shiftOf(anchor.outer, goal);
    return { x: outer.x + anchor.left - at.x, y: outer.y + anchor.top - at.y };
  }

  shifts(goal?: Goal): Map<Region | null, Shift> {
    return new Map(
      [null, ...this.anchors.keys()].map((region) => [region, this.shiftOf(region, goal)]),
    );
  }

  /** A surveyed box where it is now. */
  rectOf(element: Element, rect: Rect, shifts: ReadonlyMap<Region | null, Shift>): Rect {
    const { x, y } = shifts.get(this.regionAround(element)?.region ?? null) ?? { x: 0, y: 0 };
    return {
      left: rect.left + x,
      top: rect.top + y,
      right: rect.right + x,
      bottom: rect.bottom + y,
    };
  }

  /** Makes sure that all on screen can be reached and left again. */
  check(): void {
    const { last } = this;
    if (!last || last.repairs !== null) {
      return;
    }
    const screen = viewport();
    const shifts = new Map();
    const near = last.map.leaves.flatMap((leaf) => {
      const { rect, stop } = leaf;
      const isShown = rect.bottom > screen.top && rect.top < screen.bottom;
      return stop !== null && isShown && !isCovered(leaf, { map: last.map, shifts }) ? [stop] : [];
    });
    last.repairs = repair(last.map, near, screen);
  }
}

/** Before any scrolling, a bar at the top is simply what the page begins with. */
function isTopBar(element: Element, position: string): boolean {
  const { top, bottom } = element.getBoundingClientRect();
  return position === "sticky" ? bottom < innerHeight : top <= 0 && bottom < innerHeight * 0.3;
}

function scrollOf(element: Element): { x: number; y: number } {
  return { x: element.scrollLeft, y: element.scrollTop };
}

function alone(target: Target): Card {
  return { element: target.item, rect: target.rect, main: target, isLoose: true };
}
