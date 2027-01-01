import {
  type Holder,
  type Layout,
  layOut,
  type Outline,
  type Part,
  place,
  visit,
} from "../nav/layout.ts";
import { type Rect, toRect } from "../shared/geometry.ts";
import { type Card, findCards } from "./cards.ts";
import { collect, type Target } from "./collect.ts";
import { allRoots, ancestors, containsDeep, forgetRoots, HOST_TAG, parentOf } from "./dom.ts";
import { openModal, openPopup, isPageCovered } from "./overlays.ts";
import { findPanels, isKnownPanel } from "./panels.ts";
import { HOVER_ATTRIBUTE } from "./pointer.ts";
import {
  canPageScroll,
  isPageScroller,
  isStuckToScreen,
  pageScroll,
  type Scroller,
  scrollsAlong,
} from "./scroll.ts";

/** How many screens past the edges are surveyed. */
const REACH = 2;
/** How far a page can scroll before what comes next might not have been surveyed. */
const SLACK = 0.9;

/** Some stops and what holds them. */
export interface Chart {
  stops: Card[];
  layout: Layout;
  /** Which stop an element is, by its card and by its main target. */
  indexOf: Map<Element, number>;
}

/**
 * What there is on the page, good until something changes. It says what things are, and never where:
 * boxes are read when a press asks, which is quick, so scrolling makes none of it wrong.
 */
export interface Survey extends Chart {
  /** What has the page's attention, if not all of it. */
  scope: Element | null;
  targets: Target[];
}

type Kind = Pick<Holder, "scrolls" | "stays" | "isPanel">;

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
  /** How what an element holds moves, for those that are more than a plain container. */
  private kinds = new Map<Element, Kind>();
  /** Which elements of those that can be stuck to the screen are. */
  private stuck = new Map<Element, boolean>();
  /** The top left corner of each box when it was surveyed. */
  private corners = new Map<Element, { left: number; top: number }>();
  private inner = new Map<Element, Chart>();
  /** How far everything that scrolls had scrolled. */
  private scrolled = new Map<Element, { x: number; y: number }>();
  private page = { x: 0, y: 0 };
  private readonly scroller: Scroller;
  private readonly observer = new MutationObserver((records) => this.note(records));

  constructor(scroller: Scroller) {
    this.scroller = scroller;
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
      !this.hasStrayed()
    );
  }

  /** Whether anything has scrolled so far that what comes next was not looked at. */
  private hasStrayed(): boolean {
    const isFar = (now: { x: number; y: number }, then: { x: number; y: number }): boolean =>
      Math.abs(now.y - then.y) > innerHeight * SLACK ||
      Math.abs(now.x - then.x) > innerWidth * SLACK;
    return (
      isFar(pageScroll(), this.page) ||
      [...this.scrolled].some(([element, then]) =>
        isFar({ x: element.scrollLeft, y: element.scrollTop }, then),
      )
    );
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
    if (!this.last || !this.holds(controls)) {
      return this.take(controls);
    }
    if ([...this.stuck].some(([element, isStuck]) => isStuckToScreen(element) !== isStuck)) {
      // The same things, but a bar came loose, or stopped going along with the page.
      this.forgetMoves();
      this.last = { ...this.last, ...this.chart(this.last.stops) };
    }
    return this.last;
  }

  private forgetMoves(): void {
    this.kinds = new Map();
    this.stuck = new Map();
    this.inner = new Map();
    this.scrolled = new Map();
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
    this.forgetMoves();
    this.corners = new Map();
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
    for (const element of [
      ...targets.map(({ item }) => item),
      ...stops.map((stop) => stop.element),
    ]) {
      const { left, top } = element.getBoundingClientRect();
      this.corners.set(element, { left, top });
    }
    this.last = { ...this.chart(stops), scope, targets };
    return this.last;
  }

  /** Stops with what holds them, as the page has it. */
  private chart(stops: Card[]): Chart {
    const outline: Holder = { members: [] };
    const holders = new Map<Element, Holder>();
    const holderOf = (element: Element | null): Holder => {
      if (!element) {
        return outline;
      }
      const known = holders.get(element);
      if (known) {
        return known;
      }
      const kind = this.kindOf(element);
      const holder: Holder = { members: [], ...kind };
      if (kind.scrolls || kind.isPanel) {
        holder.box = () => this.settled(element, toRect(element.getBoundingClientRect()));
      }
      holders.set(element, holder);
      holderOf(parentOf(element)).members.push(holder);
      return holder;
    };
    const indexOf = new Map<Element, number>();
    for (const [index, { main }] of stops.entries()) {
      indexOf.set(main.item, index);
    }
    for (const [index, { element }] of stops.entries()) {
      indexOf.set(element, index);
      // A button that floats on its own is all there is to what floats.
      const isAlone = this.kindOf(element).stays;
      const member: Outline = index;
      holderOf(isAlone ? element : parentOf(element)).members.push(member);
    }
    const layout = layOut(outline);
    const elements = new Map([...holders].map(([element, holder]) => [holder, element]));
    const recall = (part: Part): void => {
      const element = part.holder && elements.get(part.holder);
      const last = element && lastIn.get(element);
      part.last = (last && layout.leaves[indexOf.get(last) ?? -1]) ?? null;
      part.members.forEach(recall);
    };
    layout.roots.forEach(recall);
    return { stops, layout, indexOf };
  }

  /** What is inside a card, in the same way. */
  within(card: Element, targets: () => Target[]): Chart {
    const known = this.inner.get(card);
    if (known) {
      return known;
    }
    const chart = this.chart(targets().map(alone));
    this.inner.set(card, chart);
    return chart;
  }

  /** Remembers that focus is on a stop now, in everything around it. */
  visit(element: Element): void {
    for (const parent of ancestors(element)) {
      lastIn.set(parent, element);
    }
    const leaf = this.last?.layout.leaves[this.last.indexOf.get(element) ?? -1];
    if (leaf) {
      visit(leaf);
    }
  }

  /** The control that was used last in a row of them, if it is still there. */
  lastWithin(element: Element): Element | null {
    const last = lastIn.get(element);
    return last && last !== element && containsDeep(element, last) ? last : null;
  }

  /** What lies over the page and stays there: bars, buttons in a corner. */
  floating(): Element[] {
    return [...this.kinds].flatMap(([element, { stays }]) => (stays ? [element] : []));
  }

  private kindOf(element: Element): Kind {
    const known = this.kinds.get(element);
    if (known) {
      return known;
    }
    const style = getComputedStyle(element);
    const isStuck = isStuckToScreen(element, style);
    if (style.position === "sticky") {
      this.stuck.set(element, isStuck);
    }
    const isPanel = isKnownPanel(element);
    const kind: Kind = {
      isPanel,
      // Where the page does not scroll, it makes no difference that a panel would stay.
      stays: isStuck && !(isPanel && !canPageScroll()),
      scrolls: (isPageScroller(element) ? null : scrollsAlong(element, style)) ?? undefined,
    };
    if (kind.scrolls) {
      this.scrolled.set(element, { x: element.scrollLeft, y: element.scrollTop });
    }
    this.kinds.set(element, kind);
    return kind;
  }

  /** A box where it will be once scrolling settles. What something scrolls in itself does not move it. */
  private settled(element: Element, rect: Rect): Rect {
    const from = isStuckToScreen(element) ? null : parentOf(element);
    const { x, y } = from ? this.scroller.pendingFor(from) : { x: 0, y: 0 };
    return {
      left: rect.left - x,
      top: rect.top - y,
      right: rect.right - x,
      bottom: rect.bottom - y,
    };
  }

  /** A surveyed box where it is now. Changes of size are changes of the page, and mean a new survey. */
  rectOf(element: Element, rect: Rect): Rect {
    const then = this.corners.get(element);
    const now = element.getBoundingClientRect();
    const [x, y] = then ? [now.left - then.left, now.top - then.top] : [0, 0];
    return {
      left: rect.left + x,
      top: rect.top + y,
      right: rect.right + x,
      bottom: rect.bottom + y,
    };
  }

  /** Puts everything in a chart where it will be once scrolling settles. */
  place({ stops, layout }: Chart): void {
    const isMoving = this.scroller.isGliding();
    place(layout, (index) => {
      const stop = stops[index];
      if (!stop) {
        throw new Error(`There is no stop ${index}`);
      }
      const rect = this.rectOf(stop.element, stop.rect);
      return isMoving ? this.settled(stop.element, rect) : rect;
    });
  }
}

function alone(target: Target): Card {
  return { element: target.item, rect: target.rect, main: target, isLoose: true };
}
