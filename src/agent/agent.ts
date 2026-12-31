import { anywhere, isAhead, isVertical, next, type Position, rectNow } from "../nav/move.ts";
import { type Direction } from "../pad/buttons.ts";
import { area, center, contains, gap, toRect, type Rect, similarity } from "../shared/geometry.ts";
import { emitLog, isLogging, watchLogRecording } from "../shared/log-client.ts";
import {
  type AgentCommand,
  type AgentEvent,
  type AgentOutcome,
  type AgentReply,
  type FocusInfo,
} from "../shared/messages.ts";
import {
  cardAround,
  cardHolds,
  cardRect,
  centralCard,
  findCards,
  type Card,
  firstStop,
} from "./cards.ts";
import {
  boxOf,
  clickTargetFor,
  collect,
  isClipped,
  pictureOf,
  reachable,
  rectOf,
  type Target,
  WIDGET,
  zoneOf,
} from "./collect.ts";
import { describeElement, diagnoseDeadEnd, tagOf } from "./diagnose.ts";
import {
  activeElement,
  ancestors,
  attachStyle,
  closest,
  containsDeep,
  forgetRoots,
  hit,
  isVisible,
  nameOf,
  queryAll,
  refreshRoots,
  viewport,
} from "./dom.ts";
import { frameIdOf } from "./frames.ts";
import { refreshHoverStyles } from "./hover-styles.ts";
import { consentBanner, dismiss } from "./overlays.ts";
import {
  findPlayers,
  isFullscreen,
  isFeature,
  isMainEvent,
  mainPlayer,
  operatePlayer,
  readPlayer,
  type Player,
} from "./player.ts";
import { click, contextMenu, Hover, press, release } from "./pointer.ts";
import { recall, remember } from "./recall.ts";
import { Ring } from "./ring.ts";
import {
  coveredEdges,
  isOnScreen,
  isPageScroller,
  pinnedAncestor,
  Scroller,
  scrollerFor,
} from "./scroll.ts";
import { type Chart, type Survey, Surveyor } from "./survey.ts";
import {
  editField,
  isTextField,
  pressKey,
  readField,
  startEditing,
  type TextField,
} from "./text.ts";

/** Further than this past the edge of the screen, a vertical move reads on instead of jumping. */
const JUMP_LIMIT = 0.55;
/** Off by more than this, the focus is not where it was surveyed. */
const DRIFT = 3;
const PAGE_STEP = 0.5;
const SETTLE_MS = 150;
/** Moves that turning back can undo, one by one. */
const TRAIL = 32;
/** How long after pressing play a starting video still counts as the one asked for. */
const EXPECT_PLAY_MS = 5000;
/** How long a page gets to show again what it was left from. */
const RETURN_MS = 4000;
const SEARCH =
  "input[type=search], [role=searchbox], [role=search] input:not([type=hidden]), input[name=q], input[name=query], input[name=search], input[name=search_query], input[aria-label*=search i], input[placeholder*=search i], textarea[name=q]";
const REGIONS =
  "header, nav, main, aside, footer, article, [role=banner], [role=navigation], [role=main], [role=complementary], [role=contentinfo], [role=search], [role=dialog], [role=region]";

const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

/** One move, for retracing it. */
interface Step {
  dir: Direction;
  /** Where it led. If focus is elsewhere by now, this is no longer the way back. */
  to: FocusState;
  from: FocusState;
  lane: Rect;
}

/** What a press comes down to, before anything is done about it. */
type Decision =
  | { type: "go"; card: Card; target: Target; inside?: { card: Element; outside: Element } }
  | { type: "back"; step: Step; target: Target }
  | { type: "scroll"; scroller: Element; y: number; intoPage?: boolean }
  | { type: "bump" };

const DONE: AgentOutcome = { type: "done" };
const NONE: AgentOutcome = { type: "none" };
const MOVED: AgentOutcome = { type: "moved" };

function delta(dir: Direction): { x: number; y: number } {
  return {
    x: dir === "left" ? -1 : dir === "right" ? 1 : 0,
    y: dir === "up" ? -1 : dir === "down" ? 1 : 0,
  };
}

function isSlider(element: Element | null): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element.matches("input[type=range], input[type=color], [role=slider], [role=spinbutton]")
  );
}

function describe(element: Element): Pick<FocusInfo, "kind" | "label"> {
  const label = nameOf(element);
  if (element instanceof HTMLVideoElement) {
    return { kind: "player", label };
  }
  if (element instanceof HTMLIFrameElement) {
    return { kind: "frame", label };
  }
  if (element instanceof HTMLSelectElement) {
    return { kind: "select", label };
  }
  if (isSlider(element)) {
    return { kind: "slider", label };
  }
  if (isTextField(element) || element.matches("[role=textbox], [role=searchbox]")) {
    return { kind: "text", label };
  }
  if (
    element.matches("[type=checkbox], [type=radio], [role=checkbox], [role=radio], [role=switch]")
  ) {
    return { kind: "toggle", label };
  }
  return { kind: element.matches("a[href]") ? "link" : "button", label };
}

/** Commands that come in quick succession while something is held, so each has to be cheap. */
function isPassing(command: AgentCommand, outcome: AgentOutcome): boolean {
  return (
    (command.type === "move" && outcome.type === "moved") ||
    (command.type === "scroll" && (command.x !== 0 || command.y !== 0)) ||
    (command.type === "pointer" && command.phase === "move")
  );
}

/**
 * Exclusive focus modes. Encoding them as a union makes invalid combinations (such as being both
 * on a whole card and inside one, or keeping stale card state while in player controls) impossible.
 */
type FocusState =
  | { mode: "none" }
  | { mode: "control"; element: Element; player: Player | null }
  | { mode: "card"; card: Element; element: Element; player: Player | null; isText: boolean }
  | { mode: "inside"; card: Element; element: Element; outside: Element; player: Player | null }
  | { mode: "player-controls"; container: Element; element: Element; owner: Player };

/** A paragraph and the first link in it are one element, but not one place. */
function isSamePlace(a: FocusState, b: FocusState): boolean {
  return a.mode === b.mode && (a.mode === "none" || b.mode === "none" || a.element === b.element);
}

/** Works one frame's document on the host's behalf. */
export class Agent {
  private readonly emit: (event: AgentEvent) => void;
  /** The ring already marks the focus. A browser outline inside it only looks like a mistake. */
  private readonly focusOutline = attachStyle(
    document,
    ":focus { outline: none !important; }",
    true,
  );
  private readonly hover = new Hover();
  private readonly ring = new Ring(() => (this.focus ? this.focusRect() : null));
  private readonly scroller = new Scroller(() => this.focus);
  private state: FocusState = { mode: "none" };
  /** What opened the list or dialog that focus is in. */
  private opener: Element | null = null;
  /** The moves that led here, latest last. */
  private trail: Step[] = [];
  /** Where the user is travelling, so a column survives passing through wider items. */
  private lane: Rect = { left: 0, top: 0, right: 0, bottom: 0 };
  private readonly surveyor = new Surveyor();
  private editing: TextField | null = null;
  private dragging: Element | null = null;
  private awake = false;
  private watch = 0;
  private settling = 0;

  /** Travel starts from a point, rather than from something with a width. */
  private set anchor({ x, y }: { x: number; y: number }) {
    this.lane = { left: x, right: x, top: y, bottom: y };
  }

  private get focus(): Element | null {
    return this.state.mode === "none" ? null : this.state.element;
  }

  private get card(): Element | null {
    return this.state.mode === "card" ? this.state.card : null;
  }

  private get inside(): Element | null {
    return this.state.mode === "inside" ? this.state.card : null;
  }

  private get player(): Player | null {
    return this.state.mode === "none" || this.state.mode === "player-controls"
      ? null
      : this.state.player;
  }

  private get controls(): Element | null {
    return this.state.mode === "player-controls" ? this.state.container : null;
  }

  private get isText(): boolean {
    return this.state.mode === "card" && this.state.isText;
  }

  constructor(emit: (event: AgentEvent) => void) {
    this.emit = emit;
    watchLogRecording();
    addEventListener("pagehide", () => this.save());
    // Whatever enters the top layer covers the ring, so raise it again.
    for (const type of ["toggle", "fullscreenchange"]) {
      document.addEventListener(type, () => this.ring.raise(), true);
    }
    document.addEventListener("fullscreenchange", () => this.reportPlayer());
    for (const type of ["play", "pause"]) {
      document.addEventListener(
        type,
        () => {
          if (this.awake) {
            this.reportPlayer();
          }
        },
        true,
      );
    }
    addEventListener("popstate", () => {
      this.drop();
      this.returnUntil = performance.now() + RETURN_MS;
      if (this.awake) {
        this.emit({ type: "focus", focus: null });
      }
    });
  }

  async run(command: AgentCommand): Promise<AgentReply> {
    if (command.type !== "sleep") {
      this.wake();
    }
    const isFirst = this.focus === null;
    const before =
      import.meta.env.MODE !== "production" && isLogging() && this.focus
        ? {
            rect: this.focusRect(),
            desc: this.describeFocusForLog(),
            scrollX,
            scrollY,
          }
        : null;
    const outcome = await this.perform(command);
    const isStep =
      command.type === "move" || command.type === "scroll" || command.type === "pointer";
    // Finding players is a walk through the page, too much for every step or scroll.
    if (!isStep || this.arrivedOnPlayer || (isFirst && this.focus)) {
      this.playerState = this.readPlayer();
    }
    if (import.meta.env.MODE !== "production" && isLogging()) {
      this.traceCommand(command, outcome, before);
    }
    return {
      outcome,
      focus: this.describeFocus(isPassing(command, outcome)),
      player: this.playerState,
      at: this.focusPoint(),
    };
  }

  private hasMore = false;

  /**
   * Whether there is anything to look inside for takes a search. In passing, the last answer will do:
   * it is mostly the same from card to card, and `restHere` reports again once focus stops.
   */
  private describeFocus(inPassing = false): FocusInfo | null {
    if (!this.focus) {
      return null;
    }
    if (!inPassing) {
      const whole = this.inside || this.isText ? null : this.card;
      this.hasMore = whole !== null && this.controlsIn(whole).length > 0;
    }
    return {
      ...describe(this.focus),
      ...(this.isText ? { kind: "text-block" as const } : {}),
      more: this.hasMore && this.card !== null && !this.inside && !this.isText,
      inside: this.inside !== null,
    };
  }

  private focusPoint(): { x: number; y: number } | null {
    const rect = this.ring.isShown() ? this.controlRect() : null;
    return rect && center(this.settled(rect, this.focus));
  }

  private async perform(command: AgentCommand): Promise<AgentOutcome> {
    switch (command.type) {
      case "wake":
        return this.start();
      case "sleep":
      case "leave":
        this.sleep(command.type === "leave");
        return DONE;
      case "move":
        return this.move(command.dir);
      case "enter":
        return this.enter(command.dir);
      case "activate":
        return this.activate();
      case "background":
        return this.openInBackground();
      case "look-inside":
        return this.lookInside();
      case "top":
        return this.toTop();
      case "back":
        return this.back();
      case "next-region":
        return this.nextRegion();
      case "site-search":
        await this.leaveFullscreen();
        return this.siteSearch();
      case "scroll":
        this.scroller.setVelocity(command.x, command.y);
        return command.land && command.x === 0 && command.y === 0 ? this.landWhenStill() : DONE;
      case "adjust":
        return this.adjust(command.dir);
      case "choose":
        return this.choose(command.index);
      case "text":
        if (!this.editing?.isConnected) {
          return NONE;
        }
        if (command.op.type === "submit") {
          this.awaitResults(this.editing);
        }
        editField(this.editing, command.op);
        if (command.op.type === "blur" || command.op.type === "submit") {
          return DONE;
        }
        return { type: "edit", text: readField(this.editing) };
      case "make-room":
        this.scroller.bottomInset = command.bottom;
        this.ring.setEditing(command.bottom > 0);
        if (this.focus && command.bottom > 0) {
          this.scroller.reveal(this.focus);
        }
        return DONE;
      case "player":
        return this.operate(command.op);
      case "pointer":
        return this.point(command.phase, command.x, command.y);
      default:
        return this.focusAt(command.x, command.y);
    }
  }

  // Waking and sleeping

  private wake(): void {
    if (this.awake) {
      return;
    }
    this.awake = true;
    refreshHoverStyles();
    this.focusOutline.setDisabled(false);
    this.watch = window.setInterval(() => this.check(), 500);
    this.showFocus();
  }

  /** Shows the ring if there is something on screen to put it on. */
  private showFocus(scope = this.scope()): boolean {
    const isUsable = this.focusIsUsable(scope);
    if (isUsable) {
      this.ring.show(this.ringElement());
    }
    return isUsable;
  }

  private start(): AgentOutcome {
    if (this.showFocus()) {
      return MOVED;
    }
    const first = this.firstTarget();
    if (!first) {
      return NONE;
    }
    this.settleOn(first, false);
    return MOVED;
  }

  /** Focuses the stop a target belongs to: the whole card if it is in one. */
  private settleOn(target: Target, reveal: boolean): void {
    const card = this.cards().find(({ element }) => cardHolds(element, target.item));
    this.setFocus(card?.main ?? target, reveal, card ?? null);
  }

  private sleep(forget: boolean): void {
    this.awake = false;
    this.focusOutline.setDisabled(true);
    clearInterval(this.watch);
    clearTimeout(this.settling);
    this.ring.hide();
    this.scroller.stop();
    this.scroller.bottomInset = 0;
    this.hover.move(null, { x: 0, y: 0 });
    if (forget) {
      this.state = { mode: "none" };
    } else if (this.state.mode === "player-controls") {
      this.state = { mode: "control", element: this.state.owner.video, player: this.state.owner };
    }
  }

  private playerState: AgentReply["player"] = null;
  private expectPlayUntil = 0;
  private returnUntil = 0;

  /** Sites that swap pages themselves take a moment to bring back the one that was left. */
  private comeBack(): void {
    const left = recall(this.present());
    if (left) {
      this.returnUntil = 0;
      this.settleOn(left, false);
      this.emit({ type: "focus", focus: this.describeFocus() });
    }
  }

  private arrivedOnPlayer = false;

  /** Pages change on their own: replace a focus that has vanished, and follow the video. */
  private check(): void {
    // Scrolling needs every frame, and none of this matters until it stops.
    if (this.scroller.isMoving()) {
      return;
    }
    refreshRoots();
    refreshHoverStyles();
    if (this.focus && !(this.focus.isConnected && isVisible(boxOf(this.focus)))) {
      this.recover();
    } else if (!this.focus && performance.now() < this.returnUntil) {
      this.comeBack();
    }
    this.reportPlayer();
  }

  private readPlayer(): AgentReply["player"] {
    const players = findPlayers();
    const player = this.currentPlayer(players);
    if (!player) {
      return null;
    }
    const isAsked = !player.video.paused && performance.now() < this.expectPlayUntil;
    if (isAsked || (this.arrivedOnPlayer && isFeature(player, players.length))) {
      this.expectPlayUntil = 0;
      this.arrivedOnPlayer = false;
      return readPlayer(player, "asked");
    }
    this.arrivedOnPlayer = false;
    return readPlayer(player, isMainEvent(player, players.length) ? "main" : null);
  }

  private reportPlayer(): void {
    const state = this.readPlayer();
    if (JSON.stringify(state) !== JSON.stringify(this.playerState)) {
      this.playerState = state;
      this.emit({ type: "player", player: state });
    }
  }

  // Focus

  private lastRect: Rect | null = null;
  private focusedAt = "";

  /** The box of the control itself, whatever card it is in. */
  private controlRect(): Rect | null {
    return this.player
      ? toRect(this.player.container.getBoundingClientRect())
      : this.focus && zoneOf(this.focus);
  }

  private focusRect(): Rect {
    const rect = this.card?.isConnected ? cardRect(this.card) : this.controlRect();
    // Removed and hidden elements have no box. The last one is where to look for a replacement.
    if (rect && area(rect) > 0) {
      this.lastRect = rect;
    }
    return this.lastRect ?? { left: 0, top: 0, right: 0, bottom: 0 };
  }

  private ringElement(): Element {
    switch (this.state.mode) {
      case "card":
        return this.state.card;
      case "control":
      case "inside":
        return this.state.player?.container ?? boxOf(this.state.element);
      case "player-controls":
        return boxOf(this.state.element);
      default:
        return document.documentElement;
    }
  }

  private focusIsUsable(scope = this.scope()): boolean {
    return (
      this.focus !== null &&
      this.focus.isConnected &&
      isVisible(boxOf(this.focus)) &&
      isOnScreen(this.settled(this.focusRect(), this.focus), this.scroller.bottomInset) &&
      this.isInScope(this.focus, scope)
    );
  }

  /** What currently has the page's attention, if not the whole page. */
  private scope(): Element | null {
    return this.survey().scope;
  }

  private survey(): Survey {
    return this.surveyor.current(this.controls);
  }

  private isInScope(element: Element, scope = this.scope()): boolean {
    return !scope || containsDeep(scope, element);
  }

  /** Where a rect will be once scrolling settles. */
  private settled(rect: Rect, element: Element | null = this.focus): Rect {
    const { x, y } = this.scroller.pendingFor(element);
    return {
      left: rect.left - x,
      right: rect.right - x,
      top: rect.top - y,
      bottom: rect.bottom - y,
    };
  }

  /** Where things will be once scrolling settles. */
  private settledShifts(): Position["shifts"] {
    return this.surveyor.shifts((scroller) => this.scroller.goalOf(scroller));
  }

  /** Everything surveyed that is on screen now, where it is now. */
  private targets(): Target[] {
    const { targets } = this.survey();
    const shifts = this.surveyor.shifts();
    return targets.flatMap((target) => {
      const rect = this.surveyor.rectOf(target.item, target.rect, shifts);
      const isShown =
        rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
      return isShown ? [{ ...target, rect }] : [];
    });
  }

  /** The stops on screen, made up of what can be reached. */
  private cards(targets = this.present()): Card[] {
    return this.controls ? [] : findCards(targets);
  }

  private setFocus(
    target: Target,
    reveal = true,
    card: Card | null = null,
    inside?: { card: Element; outside: Element },
  ): void {
    const element = target.item;
    if (this.state.mode === "player-controls") {
      this.state = {
        mode: "player-controls",
        container: this.state.container,
        element,
        owner: this.state.owner,
      };
    } else if (inside) {
      this.state = {
        mode: "inside",
        card: inside.card,
        element,
        outside: inside.outside,
        player: target.player ?? null,
      };
    } else if (card && !card.isLoose) {
      this.state = {
        mode: "card",
        card: card.element,
        element,
        player: target.player ?? null,
        isText: card.isText === true,
      };
    } else if (this.state.mode === "inside" && cardHolds(this.state.card, element)) {
      this.state = {
        mode: "inside",
        card: this.state.card,
        element,
        outside: this.state.outside,
        player: target.player ?? null,
      };
    } else {
      this.state = {
        mode: "control",
        element,
        player: target.player ?? null,
      };
    }
    this.focusedAt = location.href;
    this.focusRect();
    const box = this.ringElement();
    if (reveal) {
      this.scroller.reveal(box);
    } else {
      // Focus appeared here rather than travelling, so travel starts from here. Below something wide
      // people expect the first item, not the one under its middle.
      const from = this.focusRect();
      this.lane = { ...target.rect };
      if (from.right - from.left > innerWidth * 0.5) {
        this.lane.left = from.left + 20;
        this.lane.right = this.lane.left;
      }
    }
    this.ring.show(box);
    this.focusInPage(element);
    this.surveyor.visit(this.card ?? element);
    this.restHere();
  }

  /**
   * Hovers once focus has stopped moving. Pages do a lot of work on hover, such as loading previews,
   * and doing it for everything passed on the way makes movement stutter.
   */
  private restHere(): void {
    clearTimeout(this.settling);
    this.settling = window.setTimeout(() => {
      const { focus } = this;
      if (focus?.isConnected && this.awake) {
        // A stretch of text is not one of its links, so none of them is hovered.
        this.hover.move(this.player || this.isText ? null : focus, center(rectOf(focus)));
        // Which can open a menu with nothing but styles, so that no change is reported.
        this.surveyor.forget();
        // Previews can vanish as the pointer leaves what opened them, taking the focus along.
        this.settling = window.setTimeout(() => {
          this.check();
          // Or reveal controls that change what can be done here.
          this.emit({ type: "focus", focus: this.describeFocus() });
        }, SETTLE_MS);
      }
    }, SETTLE_MS);
  }

  /** Moves the DOM focus too, except where that would do something the user did not ask for. */
  private focusInPage(element: Element): void {
    if (!(element instanceof HTMLElement || element instanceof SVGElement)) {
      return;
    }
    const active = activeElement();
    // Focusing a field can open keyboards and suggestions. That waits until it is activated.
    if (isTextField(element) || element instanceof HTMLIFrameElement) {
      return;
    }
    // Suggestions close when their field loses focus.
    const inPopup = closest(element, "[role=listbox], [role=menu], [role=option], [role=grid]");
    if (isTextField(active) && (inPopup || active.getAttribute("aria-expanded") === "true")) {
      return;
    }
    element.focus({ preventScroll: true });
    if (isTextField(active) && activeElement() === active) {
      active.blur();
    }
  }

  private firstTarget(): Target | null {
    const targets = this.present();
    const banner = consentBanner();
    const inBanner = banner && targets.find((target) => containsDeep(banner, target.item));
    if (inBanner) {
      return inBanner;
    }
    const recalled = recall(targets);
    if (recalled) {
      return recalled;
    }
    const main =
      queryAll("main, [role=main]").find(
        // Some sites give it no box of its own, which is not the same as hiding it.
        (element) => isVisible(element) || getComputedStyle(element).display === "contents",
      ) ?? null;
    return firstStop(findCards(targets), main)?.main ?? null;
  }

  /** The focused element is gone: take what now sits in its place, or start over on a new page. */
  private recover(): void {
    const from = this.lastRect;
    const distance = ({ rect }: Target): number => (from ? gap(rect, from) : 0);
    const opener = this.targets().find(({ item }) => item === this.opener);
    this.opener = null;
    if (opener) {
      // A list has closed. Back to what opened it.
      this.settleOn(opener, false);
      this.emit({ type: "focus", focus: this.describeFocus() });
      return;
    }
    const nearest =
      location.href === this.focusedAt
        ? this.targets()
            .toSorted((x, y) => distance(x) - distance(y))
            .map((target) => this.usable(target))
            .find((target) => target !== undefined)
        : this.firstTarget();
    if (nearest) {
      this.setFocus(nearest, false);
      this.emit({ type: "focus", focus: this.describeFocus() });
    } else {
      this.drop();
    }
  }

  /** What to focus for a target, if anything: a player's faded controls need no hit test. */
  private usable(target: Target): Target | undefined {
    return this.controls ? target : reachable(target);
  }

  /** Everything on screen that focus could land on now. */
  private present(): Target[] {
    return this.targets()
      .map((target) => this.usable(target))
      .filter((target) => target !== undefined);
  }

  private drop(): void {
    this.state = { mode: "none" };
    this.ring.hide();
  }

  private save(): void {
    if (this.focus) {
      remember(this.focus);
    }
  }

  // Moving

  /**
   * One rule for every direction: the next stop that way in the layout, where a stop is a card or a
   * control outside any card. Failing that, scroll on; failing that, anything that way, even inside
   * the card. So a bump means there really is nothing there.
   */
  private move(dir: Direction): AgentOutcome {
    if (this.controls) {
      this.keepControlsShown();
    }
    let isFresh = this.look();
    if (!this.showFocus()) {
      return this.landOnScreen(dir);
    }
    let decision = this.decide(dir);
    if (!isFresh && (this.isSurprised || decision.type === "bump")) {
      // Something is not as surveyed. Look again before going elsewhere, or giving up.
      this.surveyor.forget();
      isFresh = true;
      decision = this.decide(dir);
    }
    switch (decision.type) {
      case "go":
        return this.follow(dir, decision);
      case "back":
        return this.retrace(decision);
      case "scroll":
        return decision.intoPage ? (this.intoPage() ?? this.page(decision)) : this.page(decision);
      default:
        return this.bump(dir);
    }
  }

  /** Makes sure the survey still fits what is around the focus. Answers whether it is a new one. */
  private look(): boolean {
    const { last } = this.surveyor;
    const survey = this.survey();
    if (survey !== last) {
      return true;
    }
    const index = this.stopAround(survey, this.card ?? this.focus);
    const place = index === null ? null : survey.map.leaves[index];
    const card = index === null ? null : survey.stops[index]?.element;
    if (!this.focus || !place || !card?.isConnected) {
      this.surveyor.forget();
      return true;
    }
    if (card === (this.card ?? this.focus)) {
      const surveyed = rectNow(place, this.settledShifts());
      const actual = this.settled(this.focusRect(), this.focus);
      if (
        Math.abs(surveyed.left - actual.left) > DRIFT ||
        Math.abs(surveyed.top - actual.top) > DRIFT
      ) {
        this.surveyor.forget();
        return true;
      }
    }
    return false;
  }

  /** The stop an element is, or is in. */
  private stopAround({ stops, indexOf }: Chart, element: Element | null): number | null {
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

  private isSurprised = false;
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

  private decide(dir: Direction): Decision {
    this.isSurprised = false;
    const back = this.wayBack(dir);
    if (back) {
      return back;
    }
    const vertical = isVertical(dir);
    const { state } = this;
    const survey = this.survey();
    let whole = this.card;
    if (state.mode === "inside") {
      const within = this.within(dir, state.card, state.outside);
      if (within) {
        return within;
      }
      // Past the last control in here is the way out, to whatever lies beyond.
      whole = state.card;
    }
    const index = this.stopAround(survey, whole ?? this.focus);
    const stop = index === null ? undefined : survey.stops[index];
    const place = (index === null ? null : survey.map.leaves[index]) ?? null;
    const shifts = this.settledShifts();
    const open = this.opening(survey);
    const position: Position = {
      map: survey.map,
      at: place,
      rect: place
        ? rectNow(place, shifts)
        : this.settled((whole ? cardRect(whole) : this.controlRect()) ?? this.focusRect()),
      lane: this.lane,
      screen: viewport(),
      shifts,
      isOpen: (candidate) => open(candidate) !== undefined,
      withFloating: true,
    };
    const go = (to: number | null): Decision | null => {
      const card = to === null ? undefined : survey.stops[to];
      const target = to === null ? undefined : open(to);
      return card && target ? { type: "go", card, target } : null;
    };
    if (vertical) {
      return this.decideVertically(dir, position, go, stop);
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
      (stop && !stop.isLoose ? this.within(dir, stop.element, this.focus) : null) ??
      go(anywhere(dir, position)) ??
      this.toControl(dir) ?? { type: "bump" }
    );
  }

  /** Any control that way, for one inside something that is as a whole not that way. */
  private toControl(dir: Direction): Decision | null {
    const rect = this.controlRect();
    const { focus } = this;
    if (!rect || !focus) {
      return null;
    }
    const chart = this.surveyor.within(document.documentElement, () => this.survey().targets);
    const open = this.opening(chart);
    const at = chart.map.leaves[chart.indexOf.get(focus) ?? -1] ?? null;
    const found = anywhere(dir, {
      map: chart.map,
      at,
      rect: this.settled(rect, focus),
      lane: this.lane,
      screen: viewport(),
      shifts: this.settledShifts(),
      isOpen: (stop) => open(stop) !== undefined,
      withFloating: true,
    });
    const card = found === null ? undefined : chart.stops[found];
    const target = found === null ? undefined : open(found);
    if (!card || !target) {
      return null;
    }
    const whole = this.inside ?? this.card;
    const isInside = whole !== null && cardHolds(whole, target.item);
    return {
      type: "go",
      card,
      target,
      ...(isInside ? { inside: { card: whole, outside: focus } } : {}),
    };
  }

  private decideVertically(
    dir: Direction,
    position: Position,
    go: (stop: number | null) => Decision | null,
    stop: Card | undefined,
  ): Decision {
    const { map, rect, shifts } = position;
    const { y } = delta(dir);
    const scroller = this.controls ? null : scrollerFor(this.focus, 0, y);
    const isPinned = this.focusIsPinned();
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
    const isNear = (to: number | null): boolean => {
      const leaf = to === null ? undefined : map.leaves[to];
      if (!leaf) {
        return false;
      }
      const box = rectNow(leaf, shifts);
      return (y > 0 ? box.top - innerHeight : -box.bottom) <= innerHeight * JUMP_LIMIT;
    };
    const inPage = { ...position, withFloating: isPinned };
    const beside = next(dir, inPage);
    const other = isNear(beside) ? null : anywhere(dir, inPage);
    const near = isNear(beside) ? beside : isNear(other) ? other : null;
    if (near !== null) {
      return go(near) ?? { type: "bump" };
    }
    if (scroller) {
      // Something pinned inside its own scrollable sidebar scrolls that sidebar; a sticky header or
      // floating button whose scroller is the page itself jumps into the page beside it.
      return { type: "scroll", scroller, y, intoPage: isPinned && isPageScroller(scroller) };
    }
    const hasNeighbour = next("right", position) !== null || next("left", position) !== null;
    return (
      go(beside ?? other ?? next(dir, position) ?? anywhere(dir, position)) ??
      // In a grid, right goes to the next card, so down is the way into one.
      (y > 0 && stop && !stop.isLoose && hasNeighbour
        ? this.within(dir, stop.element, this.focus)
        : null) ??
      (stop?.isLoose === false || stop?.element === this.card ? null : this.toControl(dir)) ?? {
        type: "bump",
      }
    );
  }

  /** The next of a card's own controls that way, from the one that has focus. */
  private within(dir: Direction, card: Element, outside: Element | null): Decision | null {
    const { focus } = this;
    const from = this.controlRect();
    if (!focus || !outside || !from) {
      return null;
    }
    const chart = this.surveyor.within(card, () =>
      this.survey().targets.filter(({ item }) => item !== card && cardHolds(card, item)),
    );
    const { map, stops } = chart;
    const open = this.opening(chart);
    const index = stops.findIndex(({ main: { item, twins } }) =>
      [item, ...(twins ?? []).map((twin) => twin.item)].includes(focus),
    );
    const position: Position = {
      map,
      at: map.leaves[index] ?? null,
      rect: this.settled(from, focus),
      lane: this.lane,
      screen: viewport(),
      shifts: this.settledShifts(),
      isOpen: (stop) => stop !== index && open(stop) !== undefined,
      withFloating: true,
    };
    const found = next(dir, position) ?? anywhere(dir, position);
    const to = found === null ? undefined : stops[found];
    const target = found === null ? undefined : open(found);
    return to && target ? { type: "go", card: to, target, inside: { card, outside } } : null;
  }

  /** From a card's controls back to the card, where its main link is that way. */
  private toMain(dir: Direction, card: Card | undefined): Decision | null {
    const target = card && this.openOption(card.main);
    const from = this.controlRect();
    const isThatWay =
      target &&
      from &&
      (dir === "left" ? target.rect.left < from.left : target.rect.left >= from.right);
    return card && target && isThatWay ? { type: "go", card, target } : null;
  }

  private bump(dir: Direction): AgentOutcome {
    const { x, y } = delta(dir);
    this.ring.play("bump", x, y);
    return { type: "edge" };
  }

  private follow(
    dir: Direction,
    { card, target, inside }: Decision & { type: "go" },
  ): AgentOutcome {
    const { state, lane } = this;
    const outcome = this.arrive(target, inside ? null : card, inside);
    const to = this.settled(this.focusRect(), this.focus);
    this.lane = isVertical(dir) ? { ...lane, top: to.top, bottom: to.bottom } : to;
    this.trail = [...this.trail, { dir, to: this.state, from: state, lane }].slice(-TRAIL);
    return outcome;
  }

  /** Turning back returns to where each move came from, which the layout alone might not. */
  private wayBack(dir: Direction): Decision | null {
    const step = this.trail.at(-1);
    if (
      !step ||
      OPPOSITE[step.dir] !== dir ||
      !isSamePlace(step.to, this.state) ||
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
    const here = this.settled(this.focusRect(), this.focus);
    const isThatWay =
      isAhead(here, there, dir) ||
      isAhead(there, here, step.dir) ||
      contains(there, here) ||
      contains(here, there);
    const beyond = Math.max(there.top - innerHeight, -there.bottom);
    if (!target || !isThatWay || beyond > (isVertical(dir) ? innerHeight * JUMP_LIMIT : 0)) {
      return null;
    }
    return { type: "back", step, target };
  }

  private retrace({ step, target }: Decision & { type: "back" }): AgentOutcome {
    const { from, lane } = step;
    const card =
      from.mode === "card"
        ? { element: from.card, rect: cardRect(from.card), main: target, isText: from.isText }
        : null;
    const outcome = this.arrive(target, card, from.mode === "inside" ? from : undefined);
    this.trail = this.trail.slice(0, -1);
    this.lane = lane;
    return outcome;
  }

  /** From something pinned to the stop beside it in the page itself. */
  private intoPage(): AgentOutcome | null {
    const cards = this.cards(this.present().filter(({ pinned }) => !pinned));
    const card = centralCard(cards, center(this.focusRect()).x);
    return card ? this.arrive(card.main, card) : null;
  }

  // Inside a card

  /** Steps from a card to its own small controls, or back out to the card. */
  private lookInside(): AgentOutcome {
    if (this.inside) {
      return this.stepOut();
    }
    const { focus } = this;
    if (!focus || !this.focusIsUsable()) {
      return NONE;
    }
    const whole = this.card ?? cardAround(focus);
    const first = this.isText
      ? this.present().find(({ item }) => item === focus)
      : whole && this.controlsIn(whole)[0];
    if (!whole || !first) {
      // Nothing smaller in here. What a right click would do is the next best "more".
      return contextMenu(focus, center(rectOf(focus))) ? DONE : NONE;
    }
    this.setFocus(first, true, null, { card: whole, outside: focus });
    this.lane = first.rect;
    return MOVED;
  }

  /** A card's controls other than the one A already presses, in reading order. */
  private controlsIn(whole: Element): Target[] {
    const box = cardRect(whole);
    return this.targets()
      .filter((target) =>
        [target, ...(target.twins ?? [])].some(({ item }) => cardHolds(whole, item)),
      )
      .map((target) => this.usable(target))
      .filter((target) => target !== undefined)
      .filter(
        ({ item, rect, twins, player, plays }) =>
          item !== whole &&
          // A focusable post fills its card: that is the card again, not something in it.
          (player !== undefined ||
            plays === true ||
            item.matches(WIDGET) ||
            similarity(rect, box) < 0.7) &&
          item !== this.focus &&
          !twins?.some((twin) => twin.item === this.focus) &&
          cardHolds(whole, item),
      )
      .toSorted((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
  }

  private stepOut(): AgentOutcome {
    if (this.state.mode !== "inside") {
      return NONE;
    }
    const { card: inside, element, outside, player } = this.state;
    const targets = this.present();
    // Hovering may have covered the main link meanwhile, and then another would pass for it.
    const before = targets.find(({ item, twins }) =>
      [item, ...(twins ?? []).map((twin) => twin.item)].includes(outside),
    );
    const card = findCards(targets).find(({ element: candidate }) => candidate === inside);
    if (!card) {
      if (before) {
        this.setFocus(before, false);
        return MOVED;
      }
      if (element.isConnected) {
        this.state = { mode: "control", element, player };
      } else {
        this.drop();
      }
      return NONE;
    }
    const main = before ?? (outside.isConnected ? { ...card.main, item: outside } : card.main);
    this.setFocus(main, false, card);
    return MOVED;
  }

  private returnTo: { scroller: Element; top: number } | null = null;

  /** To the top, and from there back to where that was pressed. */
  private toTop(): AgentOutcome {
    const { returnTo } = this;
    const scroller = scrollerFor(this.focus, 0, -1);
    if (scroller && scroller.scrollTop > innerHeight / 4) {
      this.returnTo = { scroller, top: scroller.scrollTop };
      this.scroller.by(scroller, 0, -scroller.scrollTop);
    } else if (returnTo?.scroller.isConnected) {
      this.returnTo = null;
      this.scroller.by(returnTo.scroller, 0, returnTo.top - returnTo.scroller.scrollTop);
    } else {
      return NONE;
    }
    setTimeout(() => {
      if (this.awake && this.landInMiddle() === MOVED && this.focus) {
        this.emit({ type: "focus", focus: this.describeFocus() });
      }
    }, 450);
    return { type: "scrolled" };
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

  /** Scrolling coasts briefly after the trigger is released. */
  private async landWhenStill(): Promise<AgentOutcome> {
    for (let wait = 0; wait < 20 && this.scroller.isCoasting(); wait += 1) {
      await new Promise(requestAnimationFrame);
    }
    return this.landInMiddle();
  }

  /** Scrolling has stopped. If that left focus behind, pinned, or near an edge, take the middle. */
  private landInMiddle(): AgentOutcome {
    if (this.showFocus() && !this.focusIsPinned()) {
      const mid = center(this.focusRect()).y;
      if (mid >= innerHeight * 0.15 && mid <= innerHeight * 0.85) {
        return DONE;
      }
    }
    const cards = this.cards(this.present().filter(({ pinned }) => !pinned));
    const card = centralCard(cards, center(this.lane).x || innerWidth / 2);
    if (!card) {
      return DONE;
    }
    const { left, right } = this.lane;
    this.setFocus(card.main, false, card);
    if (right > 0) {
      this.lane = { ...this.lane, left, right };
    }
    return MOVED;
  }

  private focusIsPinned(): boolean {
    return this.focus !== null && pinnedAncestor(this.focus) !== null;
  }

  private arrive(
    target: Target,
    card: Card | null = null,
    inside?: { card: Element; outside: Element },
  ): AgentOutcome {
    this.setFocus(target, true, card, inside);
    this.arrivedOnPlayer = target.player !== undefined;
    const frameId = frameIdOf(target.item);
    return frameId === null ? MOVED : { type: "enter", frameId };
  }

  private page({ scroller, y }: { scroller: Element; y: number }): AgentOutcome {
    this.scroller.by(scroller, 0, y * innerHeight * PAGE_STEP);
    return { type: "scrolled" };
  }

  /** Nothing in view has focus: pick up at the edge the user is coming from. */
  private landOnScreen(dir: Direction): AgentOutcome {
    if (!this.focus) {
      const first = this.firstTarget();
      if (first) {
        const alreadyShown = isOnScreen(first.rect, this.scroller.bottomInset);
        this.settleOn(first, !alreadyShown);
        this.lane = this.focusRect();
        const frameId = this.focus && frameIdOf(this.focus);
        return frameId === null ? MOVED : { type: "enter", frameId };
      }
    }
    const { y } = delta(dir);
    const onScreen = this.present().filter((target) =>
      isOnScreen(target.rect, this.scroller.bottomInset),
    );
    const flowing = onScreen.filter(({ pinned }) => !pinned);
    const scroller = y === 0 ? null : scrollerFor(this.focus, 0, y);
    if (flowing.length === 0 && scroller) {
      return this.page({ scroller, y });
    }
    const from = { x: center(this.lane).x || innerWidth / 2, y: y < 0 ? innerHeight : 0 };
    const distance = ({ rect }: Target): number =>
      Math.abs(center(rect).y - from.y) +
      0.3 * Math.max(0, rect.left - from.x, from.x - rect.right);
    const nearest = (flowing.length > 0 ? flowing : onScreen).toSorted(
      (a, b) => distance(a) - distance(b),
    )[0];
    if (!nearest) {
      return { type: "edge" };
    }
    this.lane = { ...this.lane, top: nearest.rect.top, bottom: nearest.rect.bottom };
    const card = findCards(onScreen).find(({ element }) => cardHolds(element, nearest.item));
    return this.arrive(card?.main ?? nearest, card ?? null);
  }

  private enter(dir: Direction): AgentOutcome {
    this.state = { mode: "none" };
    this.anchor = { x: innerWidth / 2, y: innerHeight / 2 };
    const targets = this.present();
    const { x, y } = delta(dir);
    const edge = ({ rect }: Target): number =>
      y === 0 ? (x > 0 ? rect.left : -rect.right) + rect.top / 10 : y > 0 ? rect.top : -rect.bottom;
    const first = targets.toSorted((a, b) => edge(a) - edge(b))[0];
    return first ? this.arrive(first) : NONE;
  }

  private nextRegion(): AgentOutcome {
    const banner = consentBanner();
    const regions = [...(banner ? [banner] : []), ...queryAll(REGIONS)].filter(
      (region) => isVisible(region) && region.getBoundingClientRect().height > 8,
    );
    const { focus } = this;
    // The innermost region around the focus is the last one that contains it.
    const current = focus ? regions.findLastIndex((region) => containsDeep(region, focus)) : -1;
    const container = current >= 0 ? regions[current] : undefined;
    // Inside a long main/article section, step heading-to-heading before leaving the section.
    if (focus && container && container.matches("main, article, [role=main], [role=article]")) {
      const fromTop = this.focusRect().top;
      const heading = queryAll("h1, h2, h3").find((node) => {
        if (
          !containsDeep(container, node) ||
          containsDeep(node, focus) ||
          !isVisible(node) ||
          cardAround(node) !== null
        ) {
          return false;
        }
        return node.getBoundingClientRect().top > fromTop + 24;
      });
      if (heading) {
        const headingTop = heading.getBoundingClientRect().top;
        const target = collect({ root: container, reach: 1000 }).find(
          (item) =>
            !isClipped(item) &&
            item.item !== focus &&
            (containsDeep(heading, item.item) || item.rect.top >= headingTop - 8),
        );
        if (target) {
          this.anchor = center(target.rect);
          return this.arrive(target);
        }
      }
    }
    for (let step = 1; step <= regions.length; step += 1) {
      const region = regions[(current + step) % regions.length];
      if (!region || (focus && containsDeep(region, focus))) {
        continue;
      }
      const target = collect({ root: region, reach: 1000 }).find((item) => !isClipped(item));
      if (target) {
        this.anchor = center(target.rect);
        return this.arrive(target);
      }
    }
    return { type: "edge" };
  }

  // Acting

  private activate(): AgentOutcome {
    const { focus } = this;
    // Never act on something the user cannot see.
    if (!focus || !this.focusIsUsable()) {
      const landed = this.landInMiddle();
      return landed === MOVED ? landed : { type: "edge" };
    }
    this.ring.play("press");
    if (this.isText) {
      return this.lookInside();
    }
    if (this.player) {
      return { type: "player" };
    }
    const frameId = frameIdOf(focus);
    if (frameId !== null) {
      return { type: "enter", frameId };
    }
    if (focus instanceof HTMLSelectElement) {
      return {
        type: "choose",
        label: nameOf(focus),
        options: Array.from(focus.options, ({ text }) => text),
        selected: focus.selectedIndex,
      };
    }
    if (isSlider(focus)) {
      focus.focus({ preventScroll: true });
      return { type: "adjust" };
    }
    this.save();
    const point = center(rectOf(focus));
    if (isTextField(focus)) {
      click(focus, point);
      return this.edit(focus);
    }
    const target = clickTargetFor(focus, point);
    if (pictureOf(focus)) {
      this.expectPlayUntil = performance.now() + EXPECT_PLAY_MS;
    }
    click(target, point);
    forgetRoots();
    const active = activeElement();
    // A button that reveals a field, such as a search icon.
    if (active !== focus && isTextField(active)) {
      this.adopt(active);
      return this.edit(active);
    }
    this.followUp();
    return DONE;
  }

  /** Menus and dialogs appear a moment later: go to them, and keep the ring on top. */
  private followUp(): void {
    for (const delay of [120, 400]) {
      setTimeout(() => {
        if (!this.awake) {
          return;
        }
        forgetRoots();
        this.ring.raise();
        const { focus } = this;
        // A list or menu that took the page's focus is where the user is going next.
        const active = activeElement();
        const popup =
          active && active !== focus ? closest(active, "[role=listbox], [role=menu]") : null;
        if (active && popup && !(focus && containsDeep(popup, focus))) {
          const item = active === popup ? null : active;
          const inPopup = this.present().filter((target) => containsDeep(popup, target.item));
          const first = inPopup.find((target) => target.item === item) ?? inPopup[0];
          if (first) {
            this.opener = focus;
            this.setFocus(first, false);
            this.emit({ type: "focus", focus: this.describeFocus() });
            return;
          }
        }
        if (focus?.isConnected && !this.isInScope(focus)) {
          const first = this.firstTarget();
          if (first) {
            this.opener = focus;
            this.setFocus(first, false);
            this.emit({ type: "focus", focus: this.describeFocus() });
          }
        }
      }, delay);
    }
  }

  private adopt(element: Element): void {
    this.state = { mode: "control", element, player: null };
    this.ring.show(element);
  }

  private edit(field: TextField): AgentOutcome {
    this.editing = field;
    startEditing(field);
    return { type: "edit", text: readField(field) };
  }

  private openInBackground(): AgentOutcome {
    const { focus } = this;
    if (!focus || !this.focusIsUsable()) {
      return NONE;
    }
    const scope = this.card ?? this.inside ?? focus;
    const link =
      closest(focus, "a[href]") ??
      // In a post, the time is what links to the post itself.
      scope.querySelector("a[href]:has(time)") ??
      scope.querySelector("h1 a[href], h2 a[href], h3 a[href], h4 a[href]") ??
      scope.querySelector("a[href]");
    if (link instanceof HTMLAnchorElement && /^https?:/.test(link.href)) {
      this.ring.play("press");
      return { type: "open-tab", url: link.href };
    }
    return NONE;
  }

  private async back(): Promise<AgentOutcome> {
    if (this.state.mode === "player-controls") {
      const { owner } = this.state;
      this.focusPlayer(this.currentPlayer() ?? owner);
      return { type: "player" };
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return DONE;
    }
    if (this.inside && this.stepOut() === MOVED) {
      return MOVED;
    }
    if (await dismiss(this.focus)) {
      forgetRoots();
      if (!this.focusIsUsable()) {
        this.recover();
      }
      return DONE;
    }
    const active = activeElement();
    if (isTextField(active)) {
      active.blur();
      return DONE;
    }
    this.save();
    return NONE;
  }

  /** Pages lay themselves out again after fullscreen, and a search box appears only then. */
  private async leaveFullscreen(): Promise<void> {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      await new Promise((resolve) => {
        setTimeout(resolve, 200);
      });
    }
  }

  /** Apps show results without loading a page. Go to them, rather than staying on the search box. */
  private awaitResults(field: Element): void {
    const from = location.href;
    const delays = [400, 900, 1600, 2600, 4000];
    for (const delay of delays) {
      setTimeout(() => {
        if (!this.awake || this.focus !== field || location.href === from) {
          return;
        }
        const first = this.firstTarget();
        // Until they arrive, the first thing on the page is some button around them.
        const isResult = first?.item.matches("a[href]") === true && !first.pinned;
        if (first && first.item !== field && (isResult || delay === delays.at(-1))) {
          this.settleOn(first, false);
          this.emit({ type: "focus", focus: this.describeFocus() });
        }
      }, delay);
    }
  }

  private siteSearch(): AgentOutcome {
    const find = (): TextField | null =>
      queryAll(SEARCH).find(
        (element): element is TextField => isTextField(element) && isVisible(element),
      ) ?? null;
    let field = find();
    if (!field) {
      const opener = queryAll("button, [role=button], a").find(
        (element) => isVisible(element) && /^(open )?search\b/i.test(nameOf(element)),
      );
      if (opener) {
        click(opener, center(rectOf(opener)));
      } else {
        pressKey(document.body, "/", 191, "Slash");
      }
      forgetRoots();
      const active = activeElement();
      field = isTextField(active) ? active : find();
    }
    if (!field) {
      return NONE;
    }
    this.adopt(field);
    this.scroller.reveal(field);
    return this.edit(field);
  }

  private adjust(dir: Direction): AgentOutcome {
    const { focus } = this;
    if (!isSlider(focus)) {
      return NONE;
    }
    const { x, y } = delta(dir);
    if (focus instanceof HTMLInputElement && focus.type === "range") {
      const span = Number(focus.max || 100) - Number(focus.min || 0);
      const step = focus.step === "any" || !focus.step ? 0 : Number(focus.step);
      // A slider with thousands of steps would take minutes one at a time.
      const by = Math.max(step, span / 40) * (x - y);
      focus.valueAsNumber = Number(focus.value) + by;
      focus.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      focus.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      const keys = { left: 37, up: 38, right: 39, down: 40 };
      pressKey(focus, `Arrow${dir[0]?.toUpperCase()}${dir.slice(1)}`, keys[dir]);
    }
    return { type: "adjust" };
  }

  private choose(index: number): AgentOutcome {
    const { focus } = this;
    if (!(focus instanceof HTMLSelectElement)) {
      return NONE;
    }
    focus.selectedIndex = index;
    focus.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    focus.dispatchEvent(new Event("change", { bubbles: true }));
    return DONE;
  }

  // Players

  private currentPlayer(players = findPlayers()): Player | null {
    const { player } = this;
    const same = player && players.find(({ video }) => video === player.video);
    const main = mainPlayer(players);
    return main && isFullscreen(main) ? main : (same ?? main);
  }

  private focusPlayer(player: Player): void {
    this.state = { mode: "control", element: player.video, player };
    this.anchor = center(toRect(player.container.getBoundingClientRect()));
    // While the pad is a remote there is nothing to point at, and a frame around a film distracts.
    this.ring.hide();
    if (!isFullscreen(player)) {
      this.scroller.reveal(player.container);
    }
  }

  private async operate(op: Parameters<typeof operatePlayer>[1]): Promise<AgentOutcome> {
    const player = this.currentPlayer();
    if (!player) {
      return NONE;
    }
    if (op.type === "controls") {
      this.focusPlayer(player);
      const container = document.fullscreenElement ?? player.container;
      // One event can look like the mouse arriving; players react once it moves.
      for (let step = 0; step < 3; step += 1) {
        this.keepControlsShown();
        await new Promise((resolve) => {
          setTimeout(resolve, 80);
        });
      }
      const surface = area(toRect(player.container.getBoundingClientRect()));
      const bottom = collect({ root: container, controls: true, reach: 0 })
        // The picture itself is often clickable, but it is not one of the controls.
        .filter((target) => area(target.rect) < surface / 4)
        .toSorted((a, b) => b.rect.bottom - a.rect.bottom || a.rect.left - b.rect.left)[0];
      if (!bottom) {
        return NONE;
      }
      this.state = { mode: "player-controls", container, element: bottom.item, owner: player };
      this.setFocus(bottom, false);
      return MOVED;
    }
    this.focusPlayer(player);
    try {
      await operatePlayer(player, op);
      if (op.type === "seek") {
        // The site's own timeline shows where that landed.
        this.keepControlsShown();
      }
    } catch {
      return NONE;
    }
    this.focusPlayer(this.currentPlayer() ?? player);
    return { type: "player" };
  }

  /** Sites hide their controls when the mouse has been still for a while. */
  private keepControlsShown(): void {
    const player = this.player ?? this.currentPlayer();
    if (player) {
      const { x, y } = center(toRect(player.container.getBoundingClientRect()));
      const target = hit(x, y) ?? player.video;
      new Hover().move(target, { x: x + Math.random() * 20, y });
    }
  }

  // Cursor

  private point(phase: "move" | "down" | "up" | "context", x: number, y: number): AgentOutcome {
    const element = hit(x, y);
    const frameId = element && frameIdOf(element);
    if (element && frameId !== null) {
      const { left, top } = element.getBoundingClientRect();
      return { type: "enter", frameId, x: x - left, y: y - top };
    }
    const point = { x, y };
    if (phase === "move") {
      // The cursor is pointing now, so the ring would only confuse.
      this.ring.hide();
    }
    // While dragging, the element that was pressed keeps getting the events, as with capture.
    const target = this.dragging ?? element;
    if (!target) {
      return NONE;
    }
    switch (phase) {
      case "down":
        this.dragging = target;
        press(target, point);
        break;
      case "up": {
        const pressed = this.dragging;
        this.dragging = null;
        release(target, point);
        if (
          pressed &&
          element &&
          (containsDeep(pressed, element) || containsDeep(element, pressed))
        ) {
          return this.clickAt(element, point);
        }
        break;
      }
      case "context":
        contextMenu(target, point);
        break;
      case "move":
        this.hover.move(target, point, this.dragging ? 1 : 0);
        return this.pullAt(target, point);
    }
    return DONE;
  }

  private clickAt(element: Element, point: { x: number; y: number }): AgentOutcome {
    this.save();
    element.dispatchEvent(
      new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        detail: 1,
        clientX: point.x,
        clientY: point.y,
      }),
    );
    const field = isTextField(element)
      ? element
      : closest(element, "input, textarea, [contenteditable]");
    if (isTextField(field)) {
      this.adopt(field);
      return this.edit(field);
    }
    const select = closest(element, "select");
    if (select instanceof HTMLSelectElement) {
      this.adopt(select);
      return this.activate();
    }
    return DONE;
  }

  /** The nearest thing worth clicking, found around the cursor rather than on the whole page. */
  private pullAt(over: Element, { x, y }: { x: number; y: number }): AgentOutcome {
    const clickable = (element: Element | null): Element | null =>
      element &&
      closest(
        element,
        "a[href], button, input, select, textarea, summary, [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=checkbox], [role=switch]",
      );
    if (clickable(over)) {
      return { type: "pointed", over: true, pull: null };
    }
    for (const radius of [14, 28]) {
      for (let turn = 0; turn < 8; turn += 1) {
        const angle = (turn * Math.PI) / 4;
        const px = x + Math.cos(angle) * radius;
        const py = y + Math.sin(angle) * radius;
        const near = clickable(hit(px, py));
        if (near) {
          const rect = near.getBoundingClientRect();
          return {
            type: "pointed",
            over: false,
            pull: {
              x: Math.min(rect.right - 4, Math.max(rect.left + 4, x)) - x,
              y: Math.min(rect.bottom - 4, Math.max(rect.top + 4, y)) - y,
            },
          };
        }
      }
    }
    return { type: "pointed", over: false, pull: null };
  }

  /** Leaving the cursor: focus continues from where it was pointing. */
  private focusAt(x: number, y: number): AgentOutcome {
    const distance = ({ rect }: Target): number =>
      Math.hypot(
        Math.max(0, rect.left - x, x - rect.right),
        Math.max(0, rect.top - y, y - rect.bottom),
      );
    const nearest = this.present().toSorted((a, b) => distance(a) - distance(b))[0];
    if (!nearest) {
      return NONE;
    }
    this.anchor = center(nearest.rect);
    this.setFocus(nearest, false);
    return MOVED;
  }

  private describeFocusForLog(): string {
    switch (this.state.mode) {
      case "inside":
        return `inside ${describeElement(this.state.element, this.focusRect())}`;
      case "card": {
        const prefix =
          this.state.card !== this.state.element ? `card(${tagOf(this.state.card)}) ` : "card ";
        return `${prefix}${describeElement(this.state.element, this.focusRect())}`;
      }
      case "control":
      case "player-controls":
        return describeElement(this.state.element, this.focusRect());
      default:
        return "none";
    }
  }

  private traceCommand(
    command: AgentCommand,
    outcome: AgentOutcome,
    before: { rect: Rect; desc: string; scrollX: number; scrollY: number } | null,
  ): void {
    if (
      command.type === "pointer" ||
      command.type === "sleep" ||
      command.type === "make-room" ||
      command.type === "focus-at"
    ) {
      return;
    }
    if (command.type === "scroll") {
      if (command.x === 0 && command.y === 0) {
        return;
      }
      const dir =
        Math.abs(command.y) >= Math.abs(command.x)
          ? command.y > 0
            ? "down"
            : "up"
          : command.x > 0
            ? "right"
            : "left";
      emitLog({
        weight: 0,
        text: `scroll ${dir}`,
        foldKey: `scroll:${dir}`,
      });
      return;
    }

    const focusDesc = this.describeFocusForLog();

    if (command.type === "move") {
      const from =
        before?.rect ?? (this.focus ? this.focusRect() : { left: 0, top: 0, right: 0, bottom: 0 });
      const { x, y } = delta(command.dir);
      const afterRect = this.focus ? this.focusRect() : null;
      const scrolled =
        before !== null &&
        (Math.abs(scrollX - before.scrollX) > 4 || Math.abs(scrollY - before.scrollY) > 4);
      const wentBackward =
        outcome.type === "moved" &&
        !scrolled &&
        before !== null &&
        afterRect !== null &&
        (x !== 0
          ? (center(afterRect).x - center(before.rect).x) * x < -8
          : (center(afterRect).y - center(before.rect).y) * y < -8);

      if (outcome.type === "edge" || outcome.type === "none" || wentBackward) {
        const { targets, stops: cards } = this.survey();
        const scroller = this.controls ? null : scrollerFor(this.focus, x, y);
        const kind = wentBackward ? "backward" : outcome.type;
        const fromDesc = before?.desc ?? focusDesc;
        const toPart = wentBackward ? ` to=${focusDesc}` : "";
        emitLog({
          weight: 2,
          text: `!move ${command.dir} -> ${kind} from=${fromDesc}${toPart}`,
          details: diagnoseDeadEnd(command.dir, from, this.focus, targets, cards, scroller),
          foldKey: `${kind}:${command.dir}:${fromDesc}`,
        });
        return;
      }
      emitLog({
        weight: 0,
        text: `move ${command.dir} -> ${outcome.type} ${focusDesc}`,
      });
      return;
    }

    const bad =
      outcome.type === "none" &&
      (command.type === "wake" ||
        command.type === "activate" ||
        command.type === "look-inside" ||
        command.type === "site-search");
    const cmd =
      command.type === "player"
        ? `player:${command.op.type}`
        : command.type === "text"
          ? `text:${command.op.type}`
          : command.type;
    const playerTag =
      (command.type === "player" || outcome.type === "player") && this.playerState
        ? ` (${this.playerState.paused ? "paused" : "playing"}${this.playerState.fullscreen ? ",fs" : ""})`
        : "";
    emitLog({
      weight: bad ? 2 : 1,
      text: `${bad ? "!" : ""}${cmd} -> ${outcome.type}${playerTag} ${focusDesc}`,
    });
  }
}
