import {
  anywhere,
  diagonally,
  inCorner,
  isAhead,
  isVertical,
  next,
  onTop,
  type Position,
} from "../nav/move.ts";
import { type Direction } from "../pad/buttons.ts";
import { center, contains, type Rect, toRect } from "../shared/geometry.ts";
import { cardHolds, cardRect, type Card, type Holds } from "./cards.ts";
import { boxOf, isClipped, type Target, zoneOf } from "./collect.ts";
import { ancestors, isVisible, viewport } from "./dom.ts";
import { type Player } from "./player.ts";
import {
  coveredEdges,
  isOnScreen,
  isPageScroller,
  pinnedAncestor,
  roomIn,
  type Scroller,
  scrollerFor,
} from "./scroll.ts";
import { type Chart, type Survey, type Surveyor } from "./survey.ts";

/** Further than this past the edge of the screen, a vertical move reads on instead of jumping. */
const JUMP_LIMIT = 0.55;

/** With less than this part of the screen left to scroll, the page counts as over. */
const END = 0.2;

/**
 * Exclusive focus modes. Encoding them as a union makes invalid combinations (such as being both
 * on a whole card and inside one, or keeping stale card state while in player controls) impossible.
 */
export type FocusState =
  | { mode: "none" }
  | { mode: "control"; element: Element; player: Player | null }
  | { mode: "card"; card: Element; element: Element; player: Player | null; holds: Holds | null }
  | { mode: "inside"; card: Element; element: Element; outside: Element; player: Player | null }
  | { mode: "player-controls"; container: Element; element: Element; owner: Player };

/** A paragraph and the first link in it are one element, but not one place. */
function isSamePlace(a: FocusState, b: FocusState): boolean {
  return a.mode === b.mode && (a.mode === "none" || b.mode === "none" || a.element === b.element);
}

const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

/** One move, for retracing it. */
export interface Step {
  dir: Direction;
  /** The other direction that was pressed, for a stick held between two. */
  aside?: Direction | undefined;
  /** Whether it led that way, or straight on for want of anything there. */
  isAslant: boolean;
  /** Where it led. If focus is elsewhere by now, this is no longer the way back. */
  to: FocusState;
  from: FocusState;
  lane: Rect;
}

/** What a press comes down to, before anything is done about it. */
export type Decision =
  | {
      type: "go";
      card: Card;
      target: Target;
      inside?: { card: Element; outside: Element };
      isAslant?: boolean;
      /** Where it went, if that is the other of the two directions pressed. */
      instead?: Direction;
    }
  | { type: "back"; step: Step; target: Target }
  | { type: "scroll"; scroller: Element; y: number; intoPage?: boolean }
  | { type: "bump" };

/** Whether a press turns back on a move. */
function isOpposite(step: Step, dir: Direction, aside: Direction | undefined): boolean {
  const back = new Set([OPPOSITE[step.dir], step.aside && OPPOSITE[step.aside]]);
  return aside
    ? // Which of the two comes first is a matter of a hair.
      back.has(dir) && back.has(aside)
    : !step.isAslant && dir === OPPOSITE[step.dir];
}

/** Everything about the focus that decides where a press leads. */
export interface Here {
  survey: Survey;
  state: FocusState;
  lane: Rect;
  /** The player whose controls focus is among, if any. */
  controls: Element | null;
  /** The move that led here. */
  lastStep: Step | undefined;
  /** The box with the ring, once scrolling settles. */
  rect: Rect;
  /** The box of the control itself, whatever card it is in. */
  control: Rect | null;
  isPinned: boolean;
  /** The other direction, for a stick held between two. */
  aside?: Direction;
}

/** The card focus is on or in. */
function cardOf(state: FocusState): Element | null {
  return state.mode === "card" || state.mode === "inside" ? state.card : null;
}

export function delta(dir: Direction): { x: number; y: number } {
  return {
    x: dir === "left" ? -1 : dir === "right" ? 1 : 0,
    y: dir === "up" ? -1 : dir === "down" ? 1 : 0,
  };
}

/** The stop an element is, or is in. */
export function stopAround({ stops, indexOf }: Chart, element: Element | null): number | null {
  if (!element) {
    return null;
  }
  for (const around of [element, ...ancestors(element)]) {
    const index = indexOf.get(around);
    if (index !== undefined) {
      return index;
    }
  }
  const index = stops.findIndex((stop) => !stop.isLoose && cardHolds(stop.element, element));
  return index === -1 ? null : index;
}

/** Works out where a press leads, from what the page holds and what is really there. */
export class Planner {
  private here!: Here;
  private readonly surveyor: Surveyor;
  private readonly scroller: Scroller;
  private readonly usable: (target: Target) => Target | undefined;

  constructor(
    surveyor: Surveyor,
    scroller: Scroller,
    usable: (target: Target) => Target | undefined,
  ) {
    this.surveyor = surveyor;
    this.scroller = scroller;
    this.usable = usable;
  }

  private get focus(): Element | null {
    const { state } = this.here;
    return state.mode === "none" ? null : state.element;
  }

  private settled({ left, top, right, bottom }: Rect, element: Element | null): Rect {
    const { x, y } = this.scroller.pendingFor(element);
    return { left: left - x, right: right - x, top: top - y, bottom: bottom - y };
  }

  /** Whether the last answer met something that is no longer as surveyed. */
  isSurprised = false;
  /** Stops that were covered when last asked, so that being so again is no news. */
  private readonly closed = new WeakSet<Element>();

  /** Answers which stops of a chart can be landed on, asking the page only once about each. */
  private opening({ stops }: Chart): (stop: number) => Target | undefined {
    const known = new Map<number, Target | undefined>();
    return (stop) => {
      const main = stops[stop]?.main;
      if (main && !known.has(stop)) {
        const open = this.openOption(main);
        known.set(stop, open);
        if (open) {
          this.closed.delete(main.item);
        } else if (!this.closed.has(main.item)) {
          this.isSurprised = true;
          this.closed.add(main.item);
        }
      }
      return known.get(stop);
    };
  }

  /** What a press in a direction should do. Changes nothing yet. */
  decide(dir: Direction, here: Here): Decision {
    this.here = here;
    this.isSurprised = false;
    const back = this.wayBack(dir);
    if (back) {
      return back;
    }
    const vertical = isVertical(dir);
    const { state } = here;
    const { survey } = this.here;
    let whole = cardOf(state);
    if (state.mode === "inside") {
      const within =
        this.within(dir, state.card, state.outside, here.aside) ??
        this.within(dir, state.card, state.outside);
      if (within) {
        return within;
      }
      // Past the last control in here is the way out, to whatever lies beyond.
      whole = state.card;
    }
    const index = stopAround(survey, whole ?? this.focus);
    const stop = index === null ? undefined : survey.stops[index];
    this.surveyor.place(survey);
    const at = (index === null ? null : survey.layout.leaves[index]) ?? null;
    const open = this.opening(survey);
    const position: Position = {
      layout: survey.layout,
      at,
      rect: at ? at.rect : whole ? this.settled(cardRect(whole), whole) : here.rect,
      lane: this.here.lane,
      screen: viewport(),
      isOpen: (candidate) => open(candidate) !== undefined,
      withFloating: true,
    };
    const go = (to: number | null): Decision | null => {
      const card = to === null ? undefined : survey.stops[to];
      const leaf = to === null ? undefined : survey.layout.leaves[to];
      const target = to === null ? undefined : open(to);
      return card && leaf && target
        ? { type: "go", card: { ...card, rect: leaf.rect }, target }
        : null;
    };
    const aslant = this.decideAslant(dir, position, go);
    if (aslant) {
      return aslant;
    }
    if (here.aside) {
      return this.decideStraight(dir, here.aside, position, go);
    }
    if (vertical) {
      return this.decideVertically(dir, position, go);
    }
    if (state.mode === "inside") {
      return (
        go(next(dir, position)) ??
        go(anywhere(dir, position)) ??
        this.toMain(dir, stop) ??
        this.toControl(dir) ?? { type: "bump" }
      );
    }
    // Sideways, the row comes first, then the inside of the card, and only then the rest of the page.
    return (
      go(next(dir, position)) ??
      // A post that is a link as a whole is nowhere in particular among its own controls.
      (stop && !stop.isLoose && !this.fills(position.rect)
        ? this.within(dir, stop.element, this.focus)
        : null) ??
      go(anywhere(dir, position)) ??
      go(onTop(position)) ??
      this.toControl(dir) ?? { type: "bump" }
    );
  }

  /** Whether the control with focus is as large as the whole card. */
  private fills(card: Rect): boolean {
    const { control } = this.here;
    return control !== null && contains(this.settled(control, this.focus), card);
  }

  /** Any control that way, for one inside something that is as a whole not that way. */
  private toControl(dir: Direction): Decision | null {
    const rect = this.here.control;
    const { focus } = this;
    if (!rect || !focus) {
      return null;
    }
    const chart = this.surveyor.within(document.documentElement, () => this.here.survey.targets);
    const open = this.opening(chart);
    this.surveyor.place(chart);
    const at = chart.layout.leaves[chart.indexOf.get(focus) ?? -1] ?? null;
    const position: Position = {
      layout: chart.layout,
      at,
      rect: this.settled(rect, focus),
      lane: this.here.lane,
      screen: viewport(),
      isOpen: (stop) => open(stop) !== undefined,
      withFloating: true,
    };
    const found = anywhere(dir, position);
    const card = found === null ? undefined : chart.stops[found];
    const target = found === null ? undefined : open(found);
    if (!card || !target) {
      return null;
    }
    const whole = cardOf(this.here.state);
    const isInside = whole !== null && cardHolds(whole, target.item);
    return {
      type: "go",
      card,
      target,
      ...(isInside ? { inside: { card: whole, outside: focus } } : {}),
    };
  }

  /** With a stick held between two directions: what is on that side, if anything is. */
  private decideAslant(
    dir: Direction,
    position: Position,
    go: (stop: number | null) => Decision | null,
  ): Decision | null {
    const { aside, isPinned } = this.here;
    if (!aside) {
      return null;
    }
    const [vertical, sideways] = isVertical(dir) ? [dir, aside] : [aside, dir];
    const found = diagonally(vertical, sideways, position, {
      ...position,
      withFloating: isPinned,
    });
    const decision = found !== null && this.isNear(found, position, vertical) ? go(found) : null;
    return decision?.type === "go" ? { ...decision, isAslant: true } : null;
  }

  /**
   * With a stick held between two directions and nothing in that corner: straight on, but never to
   * where it would go against either. Above all, that leaves out what lies anywhere to the side.
   */
  private decideStraight(
    dir: Direction,
    aside: Direction,
    position: Position,
    go: (stop: number | null) => Decision | null,
  ): Decision {
    const level = isVertical(dir) ? null : go(next(dir, position));
    if (level) {
      return level;
    }
    const [vertical, sideways] = isVertical(dir) ? [dir, aside] : [aside, dir];
    const decision = this.decideVertically(vertical, position, go);
    if (decision.type !== "go") {
      return decision;
    }
    const { left, right } = decision.card.rect;
    const isAgainst =
      sideways === "right" ? right <= position.rect.left : left >= position.rect.right;
    if (isAgainst) {
      const found = inCorner(vertical, sideways, position);
      const far = this.isNear(found, position, vertical) ? go(found) : null;
      return far?.type === "go" ? { ...far, isAslant: true } : { type: "bump" };
    }
    return { ...decision, ...(vertical === dir ? {} : { instead: vertical }) };
  }

  /** Whether a vertical move may go that far past the edge of the screen. */
  private isNear(stop: number | null, { layout }: Position, dir: Direction): boolean {
    const box = (stop === null ? undefined : layout.leaves[stop])?.rect;
    return (
      box !== undefined &&
      (dir === "down" ? box.top - innerHeight : -box.bottom) <= innerHeight * JUMP_LIMIT
    );
  }

  private decideVertically(
    dir: Direction,
    position: Position,
    go: (stop: number | null) => Decision | null,
  ): Decision {
    const { rect } = position;
    const { y } = delta(dir);
    const scroller = this.here.controls ? null : scrollerFor(this.focus, 0, y);
    const isPinned = this.here.isPinned;
    // Something taller than the screen is read through before moving on.
    const rest = y > 0 ? rect.bottom - innerHeight + this.scroller.bottomInset : -rect.top;
    if (
      scroller &&
      rest > innerHeight * 0.1 &&
      rect.bottom - rect.top > innerHeight * 0.6 &&
      !isPinned
    ) {
      return { type: "scroll", scroller, y };
    }
    // What floats over the page is as good as in it once that has no more to move.
    const hasEnded = scroller === null || roomIn(scroller, y) < innerHeight * END;
    const inPage = { ...position, withFloating: isPinned || hasEnded };
    const beside = next(dir, inPage);
    const isNear = this.isNear(beside, position, dir);
    const near = isNear ? beside : anywhere(dir, inPage);
    if (this.isNear(near, position, dir)) {
      return go(near) ?? { type: "bump" };
    }
    if (scroller) {
      // Something pinned inside its own scrollable sidebar scrolls that sidebar; a sticky header or
      // floating button whose scroller is the page itself jumps into the page beside it.
      return { type: "scroll", scroller, y, intoPage: isPinned && isPageScroller(scroller) };
    }
    return (
      go(next(dir, position)) ??
      go(anywhere(dir, position)) ??
      this.toControl(dir) ?? { type: "bump" }
    );
  }

  /** The next of a card's own controls that way, from the one that has focus. */
  private within(
    dir: Direction,
    card: Element,
    outside: Element | null,
    aside?: Direction,
  ): Decision | null {
    const { focus } = this;
    const from = this.here.control;
    if (!focus || !outside || !from) {
      return null;
    }
    const chart = this.surveyor.within(card, () =>
      this.here.survey.targets.filter(({ item }) => item !== card && cardHolds(card, item)),
    );
    const { layout, stops } = chart;
    this.surveyor.place(chart);
    const open = this.opening(chart);
    const index = stops.findIndex(({ main: { item, twins } }) =>
      [item, ...(twins ?? []).map((twin) => twin.item)].includes(focus),
    );
    const position: Position = {
      layout,
      at: layout.leaves[index] ?? null,
      rect: this.settled(from, focus),
      lane: this.here.lane,
      screen: viewport(),
      isOpen: (stop) => stop !== index && open(stop) !== undefined,
      withFloating: true,
    };
    const found = !aside
      ? (next(dir, position) ?? anywhere(dir, position))
      : isVertical(dir)
        ? diagonally(dir, aside, position)
        : diagonally(aside, dir, position);
    const to = found === null ? undefined : stops[found];
    const target = found === null ? undefined : open(found);
    return to && target
      ? { type: "go", card: to, target, inside: { card, outside }, isAslant: aside !== undefined }
      : null;
  }

  /** From a card's controls back to the card, where its main link is that way. */
  private toMain(dir: Direction, card: Card | undefined): Decision | null {
    const target = card && this.openOption(card.main);
    const from = this.here.control;
    const isThatWay =
      target &&
      from &&
      (dir === "left" ? target.rect.left < from.left : target.rect.left >= from.right);
    return card && target && isThatWay ? { type: "go", card, target } : null;
  }

  /** Turning back returns to where each move came from, which the layout alone might not. */
  private wayBack(dir: Direction): Decision | null {
    const step = this.here.lastStep;
    if (
      !step ||
      !isOpposite(step, dir, this.here.aside) ||
      !isSamePlace(step.to, this.here.state) ||
      step.from.mode === "none" ||
      !step.from.element.isConnected ||
      !isVisible(boxOf(step.from.element))
    ) {
      return null;
    }
    const { from } = step;
    const { element } = from;
    const player = from.mode === "player-controls" ? null : from.player;
    const target = this.openOption({
      item: element,
      rect: player ? toRect(player.container.getBoundingClientRect()) : zoneOf(element),
      pinned: pinnedAncestor(element) !== null,
      ...(player ? { player } : {}),
    });
    const there = this.settled(
      from.mode === "card" ? cardRect(from.card) : (target?.rect ?? zoneOf(element)),
      element,
    );
    const here = this.here.rect;
    const isThatWay =
      // Between two directions, a move is at least to another row.
      step.isAslant ||
      isAhead(here, there, dir) ||
      isAhead(there, here, step.dir) ||
      contains(there, here) ||
      contains(here, there);
    const beyond = Math.max(there.top - innerHeight, -there.bottom);
    if (
      !target ||
      !isThatWay ||
      beyond > (isVertical(dir) || step.isAslant ? innerHeight * JUMP_LIMIT : 0)
    ) {
      return null;
    }
    return { type: "back", step, target };
  }

  /** The target or a stand-in for it, if it is in reach now or after scrolling. */
  private openOption(target: Target): Target | undefined {
    return [target, ...(target.twins ?? [])].find((option) => {
      const raw = { ...option, rect: option.player ? option.rect : zoneOf(option.item) };
      // Scrolling cannot bring a pinned element on screen, so off screen it is out of reach.
      return isOnScreen(raw.rect)
        ? this.usable(raw) !== undefined || (!option.pinned && this.isUnderBar(raw.rect))
        : !option.pinned && !isClipped(raw);
    });
  }

  /** Whether only a bar at the edge of the screen is in the way, and the page can scroll it clear. */
  private isUnderBar(rect: Rect): boolean {
    const { top, bottom } = coveredEdges();
    const { y } = center(rect);
    return (
      (y < top && scrollerFor(this.focus, 0, -1) !== null) ||
      (y > innerHeight - bottom && scrollerFor(this.focus, 0, 1) !== null)
    );
  }
}
