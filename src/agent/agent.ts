import { type Direction } from "../pad/buttons.ts";
import {
  area,
  center,
  gap,
  rankCandidates,
  toRect,
  type Candidate,
  type Rect,
} from "../shared/geometry.ts";
import {
  type AgentCommand,
  type AgentEvent,
  type AgentOutcome,
  type AgentReply,
  type FocusInfo,
  type MoveBy,
} from "../shared/messages.ts";
import { cardAround, centralCard, findCards, type Card } from "./cards.ts";
import {
  boxOf,
  collect,
  isClipped,
  pictureOf,
  reachable,
  rectOf,
  type Target,
  WIDGET,
  zoneOf,
} from "./collect.ts";
import {
  activeElement,
  closest,
  containsDeep,
  forgetRoots,
  hit,
  isVisible,
  nameOf,
  queryAll,
} from "./dom.ts";
import { frameIdOf } from "./frames.ts";
import { refreshHoverStyles } from "./hover-styles.ts";
import { consentBanner, dismiss, isPageCovered, openModal } from "./overlays.ts";
import {
  findPlayers,
  isFullscreen,
  isMainEvent,
  mainPlayer,
  operatePlayer,
  readPlayer,
  type Player,
} from "./player.ts";
import { click, contextMenu, Hover, press, release } from "./pointer.ts";
import { recall, remember } from "./recall.ts";
import { Ring } from "./ring.ts";
import { isOnScreen, pinnedAncestor, Scroller, scrollerFor } from "./scroll.ts";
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
const PAGE_STEP = 0.5;
const MANY_LINKS = 4;
const SETTLE_MS = 150;
/** How long after pressing play a starting video still counts as the one asked for. */
const EXPECT_PLAY_MS = 5000;
const SEARCH =
  "input[type=search], [role=searchbox], [role=search] input:not([type=hidden]), input[name=q], input[name=query], input[name=search], input[name=search_query], input[aria-label*=search i], input[placeholder*=search i], textarea[name=q]";
const REGIONS =
  "header, nav, main, aside, footer, article, [role=banner], [role=navigation], [role=main], [role=complementary], [role=contentinfo], [role=search], [role=dialog], [role=region]";

const DONE: AgentOutcome = { type: "done" };
const NONE: AgentOutcome = { type: "none" };
const MOVED: AgentOutcome = { type: "moved" };

function delta(dir: Direction): { x: number; y: number } {
  return {
    x: dir === "left" ? -1 : dir === "right" ? 1 : 0,
    y: dir === "up" ? -1 : dir === "down" ? 1 : 0,
  };
}

/** The first target of at least typical size, which passes over logos, icons and vote arrows. */
function prominent(targets: readonly Target[]): Target | undefined {
  const own = targets.filter(({ item }) => !(item instanceof HTMLIFrameElement));
  const sizes = own.map(({ rect }) => area(rect)).sort((a, b) => a - b);
  const typical = sizes[Math.floor((sizes.length - 1) / 2)] ?? 0;
  return own.find(
    ({ item, rect }) =>
      area(rect) >= typical * 0.6 && (nameOf(item) !== "" || rect.bottom - rect.top > 48),
  );
}

/** On a page of links, the content is a link. Buttons there are filters and menus. */
function mainTarget(targets: readonly Target[]): Target | undefined {
  const links = targets.filter(({ item }) => item.matches("a[href]"));
  return prominent(links.length >= MANY_LINKS ? links : targets);
}

function isSlider(element: Element | null): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element.matches("input[type=range], input[type=color], [role=slider], [role=spinbutton]")
  );
}

function describe(element: Element): FocusInfo {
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

/** Works one frame's document on the host's behalf. */
export class Agent {
  private readonly emit: (event: AgentEvent) => void;
  private readonly hover = new Hover();
  private readonly ring = new Ring(() => (this.focus ? this.focusRect() : null));
  private readonly scroller = new Scroller(() => this.focus);
  private focus: Element | null = null;
  private player: Player | null = null;
  /** Set while focus is on a whole card. `focus` is then what A does on it. */
  private card: Element | null = null;
  /** Where the user is travelling, so a column survives passing through wider items. */
  private anchor = { x: 0, y: 0 };
  /** Set while the user is among a player's own controls. */
  private controls: Element | null = null;
  private editing: TextField | null = null;
  private dragging: Element | null = null;
  private awake = false;
  private watch = 0;
  private settling = 0;

  constructor(emit: (event: AgentEvent) => void) {
    this.emit = emit;
    addEventListener("pagehide", () => this.save());
    // Whatever enters the top layer covers the ring, so raise it again.
    for (const type of ["toggle", "fullscreenchange"]) {
      document.addEventListener(type, () => this.ring.raise(), true);
    }
    document.addEventListener("fullscreenchange", () => this.reportPlayer());
    addEventListener("popstate", () => this.drop());
  }

  async run(command: AgentCommand): Promise<AgentReply> {
    if (command.type !== "sleep") {
      this.wake();
    }
    const outcome = await this.perform(command);
    // Finding players is a walk through the page, too much for every step or scroll.
    if (command.type !== "move" && command.type !== "scroll" && command.type !== "pointer") {
      this.playerState = this.readPlayer();
    }
    return { outcome, focus: this.focus && describe(this.focus), player: this.playerState };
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
        return this.move(command.dir, command.by);
      case "enter":
        return this.enter(command.dir);
      case "activate":
        return this.activate();
      case "secondary":
        return this.secondary();
      case "back":
        return this.back();
      case "next-region":
        return this.nextRegion();
      case "site-search":
        return this.siteSearch();
      case "scroll":
        this.scroller.setVelocity(command.x, command.y);
        return command.land && command.x === 0 && command.y === 0 ? this.landInMiddle() : DONE;
      case "adjust":
        return this.adjust(command.dir);
      case "choose":
        return this.choose(command.index);
      case "text":
        if (!this.editing?.isConnected) {
          return NONE;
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
    this.watch = window.setInterval(() => this.check(), 500);
    this.showFocus();
  }

  /** Shows the ring if there is something on screen to put it on. */
  private showFocus(): boolean {
    const isUsable = this.focusIsUsable();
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
    this.setFocus(first, false);
    return MOVED;
  }

  private sleep(forget: boolean): void {
    this.awake = false;
    clearInterval(this.watch);
    clearTimeout(this.settling);
    this.ring.hide();
    this.scroller.stop();
    this.scroller.bottomInset = 0;
    this.hover.move(null, { x: 0, y: 0 });
    this.controls = null;
    if (forget) {
      this.card = null;
      this.focus = null;
      this.player = null;
    }
  }

  private playerState: AgentReply["player"] = null;
  private expectPlayUntil = 0;

  /** Pages change on their own: replace a focus that has vanished, and follow the video. */
  private check(): void {
    refreshHoverStyles();
    if (this.focus && !(this.focus.isConnected && isVisible(boxOf(this.focus)))) {
      this.recover();
    }
    this.reportPlayer();
  }

  private readPlayer(): AgentReply["player"] {
    const players = findPlayers();
    const player = this.currentPlayer(players);
    if (!player) {
      return null;
    }
    if (!player.video.paused && performance.now() < this.expectPlayUntil) {
      this.expectPlayUntil = 0;
      return readPlayer(player, "asked");
    }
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
    const rect = this.card?.isConnected
      ? toRect(this.card.getBoundingClientRect())
      : this.controlRect();
    // Removed and hidden elements have no box. The last one is where to look for a replacement.
    if (rect && area(rect) > 0) {
      this.lastRect = rect;
    }
    return this.lastRect ?? { left: 0, top: 0, right: 0, bottom: 0 };
  }

  private ringElement(): Element {
    return (
      this.card ??
      this.player?.container ??
      (this.focus ? boxOf(this.focus) : document.documentElement)
    );
  }

  private focusIsUsable(): boolean {
    return (
      this.focus !== null &&
      this.focus.isConnected &&
      isVisible(boxOf(this.focus)) &&
      isOnScreen(this.settled(this.focusRect(), false), this.scroller.bottomInset) &&
      this.isInScope(this.focus)
    );
  }

  private isInScope(element: Element): boolean {
    const scope = this.controls ?? openModal();
    return !scope || containsDeep(scope, element);
  }

  /** Where a rect will be once scrolling settles. */
  private settled(rect: Rect, pinned: boolean): Rect {
    const { x, y } = pinned ? { x: 0, y: 0 } : this.scroller.pending();
    return {
      left: rect.left - x,
      right: rect.right - x,
      top: rect.top - y,
      bottom: rect.bottom - y,
    };
  }

  private targets(reach?: number): Target[] {
    const root = this.controls ?? openModal();
    return collect({
      root,
      pinnedOnly: !root && isPageCovered(),
      controls: this.controls !== null,
      ...(reach === undefined ? {} : { reach }),
    });
  }

  private setFocus(target: Target, reveal = true, card: Card | null = null): void {
    const element = target.item;
    this.card = card?.element ?? null;
    this.focus = element;
    this.player = target.player ?? null;
    this.focusedAt = location.href;
    this.focusRect();
    const box = this.ringElement();
    if (reveal) {
      this.scroller.reveal(box);
    } else {
      // Focus appeared here rather than travelling, so travel starts from here.
      this.anchor = center(target.rect);
    }
    this.ring.show(box);
    this.focusInPage(element);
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
        this.hover.move(this.player ? null : focus, center(rectOf(focus)));
        // Previews can vanish as the pointer leaves what opened them, taking the focus along.
        this.settling = window.setTimeout(() => this.check(), SETTLE_MS);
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
    const byPosition = targets.toSorted(
      (a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left,
    );
    const main = queryAll("main, [role=main], article").find(isVisible);
    const flowing = byPosition.filter(({ pinned }) => !pinned);
    const inMain = main ? flowing.filter(({ item }) => containsDeep(main, item)) : [];
    return (
      byPosition.find((target) => target.player) ??
      mainTarget(inMain) ??
      mainTarget(flowing) ??
      byPosition[0] ??
      null
    );
  }

  /** The focused element is gone: take what now sits in its place, or start over on a new page. */
  private recover(): void {
    const from = this.lastRect;
    const distance = ({ rect }: Target): number => (from ? gap(rect, from) : 0);
    const nearest =
      location.href === this.focusedAt
        ? this.targets(0)
            .toSorted((x, y) => distance(x) - distance(y))
            .map((target) => this.usable(target))
            .find((target) => target !== undefined)
        : this.firstTarget();
    if (nearest) {
      this.setFocus(nearest, false);
      this.emit({ type: "focus", focus: describe(nearest.item) });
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
    return this.targets(0)
      .map((target) => this.usable(target))
      .filter((target) => target !== undefined);
  }

  private drop(): void {
    this.focus = null;
    this.card = null;
    this.player = null;
    this.controls = null;
    this.ring.hide();
  }

  private save(): void {
    if (this.focus) {
      remember(this.focus);
    }
  }

  // Moving

  private move(dir: Direction, by: MoveBy): AgentOutcome {
    if (this.controls) {
      this.keepControlsShown();
    }
    if (!this.showFocus()) {
      return this.landOnScreen(dir);
    }
    const { x, y } = delta(dir);
    const scroller = this.controls ? null : scrollerFor(this.focus, x, y);
    // Something taller than the screen is read through before moving on.
    const { top, bottom } = this.settled(this.focusRect(), this.focusIsPinned());
    const rest = y > 0 ? bottom - innerHeight + this.scroller.bottomInset : -top;
    if (y !== 0 && scroller && rest > innerHeight * 0.1 && bottom - top > innerHeight * 0.6) {
      return this.page(scroller, y);
    }
    const targets = this.targets();
    const moved =
      by === "card" && !this.controls
        ? this.moveByCard(dir, targets, scroller)
        : this.moveByControl(dir, targets, scroller);
    if (moved) {
      return moved;
    }
    if (y !== 0 && scroller) {
      return this.page(scroller, y);
    }
    this.ring.play("bump", x, y);
    return { type: "edge" };
  }

  private moveByControl(
    dir: Direction,
    targets: readonly Target[],
    scroller: Element | null,
  ): AgentOutcome | null {
    const { focus } = this;
    const others = targets.filter(
      ({ item, twins }) => item !== focus && !twins?.some((twin) => twin.item === focus),
    );
    const go = (options: readonly Target[]): AgentOutcome | null =>
      this.travel(
        dir,
        this.controlRect(),
        options.map((target) => ({
          item: { target, card: null },
          rect: target.rect,
          pinned: target.pinned,
        })),
        scroller,
      );
    // What is on the same card comes first, or its smaller controls would be passed over for
    // something straight ahead on the next one.
    const card = focus && cardAround(focus);
    const near = card ? others.filter(({ item }) => item !== card && containsDeep(card, item)) : [];
    return (near.length > 0 ? go(near) : null) ?? go(others);
  }

  private moveByCard(
    dir: Direction,
    targets: readonly Target[],
    scroller: Element | null,
  ): AgentOutcome | null {
    const { focus } = this;
    const cards = findCards(targets);
    const current = cards.find(
      ({ element }) => element === this.card || (focus && containsDeep(element, focus)),
    );
    const moved = this.travel(
      dir,
      current?.rect ?? this.controlRect(),
      cards
        .filter((card) => card !== current)
        .map((card) => ({
          item: { target: card.main, card },
          rect: card.rect,
          pinned: card.main.pinned,
        })),
      scroller,
    );
    // Where the page has no cards that way, small things are better than nothing. In running text,
    // reading on is better still.
    const stuck = !moved && !scroller && (!current || dir === "up" || dir === "down");
    return stuck ? this.moveByControl(dir, targets, scroller) : moved;
  }

  /** Goes to the best reachable option in a direction, or answers null if scrolling should come first. */
  private travel(
    dir: Direction,
    from: Rect | null,
    options: Candidate<{ target: Target; card: Card | null }>[],
    scroller: Element | null,
  ): AgentOutcome | null {
    const pinned = this.focusIsPinned();
    const { y } = delta(dir);
    const vertical = y !== 0;
    for (const option of options) {
      option.rect = this.settled(option.rect, option.pinned === true);
    }
    const ranked = rankCandidates(this.settled(from ?? this.focusRect(), pinned), dir, options, {
      anchor: vertical ? this.anchor.x : this.anchor.y,
      sourcePinned: pinned,
    });
    for (const { item, rect } of ranked.slice(0, 40)) {
      const { target, card } = item;
      const beyond = y > 0 ? rect.top - innerHeight : -rect.bottom;
      const tooFar = vertical && beyond > innerHeight * JUMP_LIMIT;
      if (vertical && scroller && (tooFar || (target.pinned && !pinned))) {
        return null;
      }
      const open = this.openOption(target);
      if (!open) {
        continue;
      }
      const middle = center(rect);
      this.anchor = vertical ? { x: this.anchor.x, y: middle.y } : middle;
      return this.arrive(open, card);
    }
    return null;
  }

  /** The target or a stand-in for it, if it is in reach now or after scrolling. */
  private openOption(target: Target): Target | undefined {
    return [target, ...(target.twins ?? [])].find((option) => {
      const raw = { ...option, rect: option.player ? option.rect : zoneOf(option.item) };
      // Scrolling cannot bring a pinned element on screen, so off screen it is out of reach.
      return isOnScreen(raw.rect)
        ? this.usable(raw) !== undefined
        : !option.pinned && !isClipped(raw);
    });
  }

  /** Scrolling has stopped. If that left the focus behind, take what is in the middle now. */
  private landInMiddle(): AgentOutcome {
    if (this.showFocus()) {
      return DONE;
    }
    const cards = findCards(this.present().filter(({ pinned }) => !pinned));
    const card = centralCard(cards, this.anchor.x || innerWidth / 2);
    if (!card) {
      return DONE;
    }
    const x = this.anchor.x || center(card.rect).x;
    this.setFocus(card.main, false, card);
    this.anchor.x = x;
    return MOVED;
  }

  private focusIsPinned(): boolean {
    return this.focus !== null && pinnedAncestor(this.focus) !== null;
  }

  private arrive(target: Target, card: Card | null = null): AgentOutcome {
    this.setFocus(target, true, card);
    const frameId = frameIdOf(target.item);
    return frameId === null ? MOVED : { type: "enter", frameId };
  }

  private page(scroller: Element, y: number): AgentOutcome {
    this.scroller.by(scroller, 0, y * innerHeight * PAGE_STEP);
    return { type: "scrolled" };
  }

  /** Nothing in view has focus: pick up at the edge the user is coming from. */
  private landOnScreen(dir: Direction): AgentOutcome {
    if (!this.focus) {
      const first = this.firstTarget();
      if (first) {
        this.anchor = center(first.rect);
        return this.arrive(first);
      }
    }
    const { y } = delta(dir);
    const onScreen = this.present().filter((target) =>
      isOnScreen(target.rect, this.scroller.bottomInset),
    );
    const flowing = onScreen.filter(({ pinned }) => !pinned);
    const scroller = y === 0 ? null : scrollerFor(this.focus, 0, y);
    if (flowing.length === 0 && scroller) {
      return this.page(scroller, y);
    }
    const from = { x: this.anchor.x || innerWidth / 2, y: y < 0 ? innerHeight : 0 };
    const distance = ({ rect }: Target): number =>
      Math.abs(center(rect).y - from.y) +
      0.3 * Math.max(0, rect.left - from.x, from.x - rect.right);
    const nearest = (flowing.length > 0 ? flowing : onScreen).toSorted(
      (a, b) => distance(a) - distance(b),
    )[0];
    if (!nearest) {
      return { type: "edge" };
    }
    this.anchor.y = center(nearest.rect).y;
    return this.arrive(nearest);
  }

  private enter(dir: Direction): AgentOutcome {
    this.card = null;
    this.focus = null;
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
    const inner = hit(point.x, point.y);
    // Clicking the innermost element matters to pages that look at the event's target.
    // In a focusable container such as a post, the middle could be a photo or someone's name.
    const target = inner && focus.matches(WIDGET) && containsDeep(focus, inner) ? inner : focus;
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
        if (focus?.isConnected && !this.isInScope(focus)) {
          const first = this.firstTarget();
          if (first) {
            this.setFocus(first, false);
            this.emit({ type: "focus", focus: describe(first.item) });
          }
        }
      }, delay);
    }
  }

  private adopt(element: Element): void {
    this.card = null;
    this.focus = element;
    this.player = null;
    this.ring.show(element);
  }

  private edit(field: TextField): AgentOutcome {
    this.editing = field;
    startEditing(field);
    return { type: "edit", text: readField(field) };
  }

  private secondary(): AgentOutcome {
    const { focus } = this;
    if (!focus || !this.focusIsUsable()) {
      return NONE;
    }
    const scope = this.card ?? focus;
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
    return contextMenu(focus, center(rectOf(focus))) ? DONE : NONE;
  }

  private async back(): Promise<AgentOutcome> {
    if (this.controls) {
      this.controls = null;
      const player = this.currentPlayer();
      if (player) {
        this.focusPlayer(player);
      }
      return { type: "player" };
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return DONE;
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
    this.card = null;
    this.focus = player.video;
    this.player = player;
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
      this.controls = document.fullscreenElement ?? player.container;
      // One event can look like the mouse arriving; players react once it moves.
      for (let step = 0; step < 3; step += 1) {
        this.keepControlsShown();
        await new Promise((resolve) => {
          setTimeout(resolve, 80);
        });
      }
      const surface = area(toRect(player.container.getBoundingClientRect()));
      const bottom = this.present()
        // The picture itself is often clickable, but it is not one of the controls.
        .filter((target) => area(target.rect) < surface / 4)
        .toSorted((a, b) => b.rect.bottom - a.rect.bottom || a.rect.left - b.rect.left)[0];
      if (!bottom) {
        this.controls = null;
        return NONE;
      }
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
}
