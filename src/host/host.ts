import { type Agent } from "../agent/agent.ts";
import { frameIdOf } from "../agent/frames.ts";
import { MousePointer } from "../agent/mouse.ts";
import { type MenuEntry, type OverlayKit } from "../overlays/kit.ts";
import { type Button, type Direction } from "../pad/buttons.ts";
import { detectFamily } from "../pad/glyphs.ts";
import { PadReader, type PadFrame, type PadState } from "../pad/reader.ts";
import { ACTION_IDS, ACTIONS, isBindable, isBumper, isTabSwitch } from "../shared/actions.ts";
import { emitLog, isLogging, watchLogRecording } from "../shared/log-client.ts";
import {
  ask,
  type AgentCommand,
  type AgentEvent,
  type AgentReply,
  type FocusInfo,
  type PadSession,
  type PlayerState,
  type TabAction,
} from "../shared/messages.ts";
import { setSiteMode, type Settings } from "../shared/settings.ts";
import { siteMode, usesPadNatively } from "../shared/sites.ts";
import {
  controlOf,
  controls,
  type Deed,
  meaningOf,
  placeName,
  prompts,
  type Situation,
  DISABLE,
  SWITCH,
  WAKING,
} from "./controls.ts";
import { CursorLayer } from "./cursor.ts";
import { Feedback, type Cue } from "./feedback.ts";
import { KeyboardLayer } from "./keyboard.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { type Link } from "./link.ts";
import { ControlsLayer, LauncherLayer, loadOverlays, MenuLayer } from "./overlay-layers.ts";
import { AdjustLayer, PlayerLayer, type PlayerOptions } from "./player-layer.ts";
import { PressTracker } from "./presses.ts";
import { stickSpeed, triggerSpeed } from "./speed.ts";
import { Ui } from "./ui.ts";

const FOCUS_CHECK_MS = 400;
const REPORT_MS = 15_000;
/** Tells the page-world script to hide the pad from the page, or stop hiding it. */
export const MASK_EVENT = "handheld:mask";

/** By then a page that is being left has heard of it. */
const LEAVE_MS = 400;

/** How long a page may take to notice a button that is still held. */
const CLOSING_MS = 800;
/** After leaving full screen, a second press of B must not leave the page as well. */
const AFTER_FULLSCREEN_MS = 500;

export interface HostOptions {
  agent: Agent;
  link: Link;
  settings: Settings;
  /** The start page shows only a launcher. */
  startPage: boolean;
}

/** Runs in the top frame: turns pad input into commands and draws the HUD. */
/**
 * Whether there was a page to go back to. The browser only tells about this site's own pages, so for
 * another site's the way to find out is to try: pages hear of leaving before anything loads.
 */
function goBack(): Promise<boolean> {
  const canGoBack = "navigation" in window && navigation.canGoBack;
  if (!canGoBack && history.length === 1) {
    return Promise.resolve(false);
  }
  const isCertain = canGoBack;
  return new Promise((resolve) => {
    const leaving = (): void => resolve(true);
    addEventListener("beforeunload", leaving, { once: true });
    history.back();
    setTimeout(() => {
      removeEventListener("beforeunload", leaving);
      resolve(isCertain);
    }, LEAVE_MS);
  });
}

/**
 * Chromium counts a press as user activation for a page that reads the controller itself. That is all
 * this is for: what it reads is not looked at, and a site may forbid it.
 */
function askForActivation(): void {
  try {
    navigator.getGamepads();
  } catch {}
}

export class Host implements HostApi {
  readonly ui = new Ui(async () => (await loadOverlays())?.glyph ?? null);
  settings: Settings;
  player: PlayerState | null = null;
  private playerReadAt = 0;
  private leftFullscreenAt = -Infinity;
  focusPoint: { x: number; y: number } | null = null;

  private readonly agent: Agent;
  private readonly link: Link;
  private readonly startPage: boolean;
  private readonly reader = new PadReader();
  private readonly feedback = new Feedback();
  private readonly mouse = new MousePointer();
  private readonly layers: Layer[] = [];
  private readonly presses = new PressTracker({
    top: () => this.top(),
    hasLayer: (layer) => this.layers.includes(layer),
    holdOf: (button) =>
      isBindable(button) && controlOf(button, this.situation(), this.settings).hold
        ? this.settings.holds[button]
        : null,
    holdTime: () => this.settings.holdTime,
    onTap: (button, layer) => {
      const own = isBumper(button) ? this.settings.taps[button] : "none";
      if (isTabSwitch(own)) {
        this.performAnywhere(own);
        return false;
      }
      if (layer?.press?.(button) === true) {
        return true;
      }
      if (!isBindable(button) || (this.settings.taps[button] === "back" && this.isLeaving())) {
        return false;
      }
      return this.perform(controlOf(button, this.situation(), this.settings).tap?.deed);
    },
    onHold: (action) => {
      this.cue("select");
      if (action === "close-tab") {
        this.closing = null;
        void this.tab({ type: "close", isHeld: true });
        return;
      }
      this.perform(meaningOf(action, this.situation())?.deed);
    },
    onShowHold: (button, action, durationMs) => {
      const { label = "" } = meaningOf(action, this.situation()) ?? {};
      this.ui.showHold(button, label, durationMs);
    },
    onEndHold: (completed) => this.ui.endHold(completed),
  });
  /** The page whose video already brought up the remote, so that closing it is final. */
  private remotePage = "";
  /** Whether this page was reached through the history, so that others may lie ahead of it. */
  private isRevisited = performance
    .getEntriesByType("navigation")
    .some((entry) => entry instanceof PerformanceNavigationTiming && entry.type === "back_forward");
  /** What the direction held now was pressed on. */
  private stepping: Layer | undefined;
  /** Frames focus has entered, outermost first. Commands go to the last one. */
  private frames = [0];
  private focus: FocusInfo | null = null;
  private awake = false;
  private nativePad = false;
  private toldAboutPassthrough = false;
  private padId = "";
  private padIndex = 0;
  private polling = 0;
  private lostFocus = false;
  private lastFrame = 0;
  private scrolling = false;
  private fullFor = 0;
  private busy = 0;
  private restUntil = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private windowFocused = false;
  private checkedFocusAt = -Infinity;

  constructor({ agent, link, settings, startPage }: HostOptions) {
    this.agent = agent;
    this.link = link;
    link.onPads = () => {
      this.readNews();
      this.startPolling();
    };
    this.settings = settings;
    this.startPage = startPage;
    this.nativePad = !startPage && usesPadNatively(location.host + location.pathname);
    watchLogRecording();
    this.restyle();
    this.applyMask();
    addEventListener("gamepadconnected", () => this.startPolling());
    document.addEventListener("visibilitychange", () => this.restartInput());
    // Focus moving into an iframe also blurs this window, but the document still has focus then.
    addEventListener("blur", () => {
      setTimeout(() => {
        this.lostFocus = !document.hasFocus();
        // To the address bar, or to another window that has the pad from now on.
        this.refreshWindowFocus();
      });
    });
    addEventListener("focus", () => {
      if (this.lostFocus) {
        this.lostFocus = false;
        this.restartInput();
      }
    });
    addEventListener("pageshow", ({ persisted }) => {
      this.isRevisited ||= persisted;
      this.restartInput();
    });
    if ("navigation" in window) {
      navigation.addEventListener("currententrychange", ({ navigationType }) => {
        if (navigationType === "push") {
          this.isRevisited = false;
        }
      });
    }
    this.refreshWindowFocus();
    this.startPolling();
  }

  // Input

  /** Called when gamepadconnected first reveals a pad on a visible page. */
  onPadConnected(padId: string): void {
    if (!this.awake && !this.isPassthrough()) {
      // Browsers only show a pad once something is pressed. That press has done its job.
      this.reader.restart();
      this.resume({ awake: true, padId, isClosing: false, hasCursor: false });
    }
    this.startPolling();
  }

  private refreshWindowFocus(): void {
    if (document.hasFocus()) {
      this.windowFocused = true;
      return;
    }
    this.checkedFocusAt = performance.now();
    void ask("window-focused", {}).then((focused) => {
      this.windowFocused = focused === true;
    });
  }

  private restartInput(): void {
    this.reader.restart();
    this.refreshWindowFocus();
    this.startPolling();
  }

  private startPolling(): void {
    // Asking for pads while prerendering would cancel the prerender.
    if (this.polling === 0 && !document.hidden) {
      this.lastFrame = performance.now();
      this.polling = requestAnimationFrame((now) => this.poll(now));
    }
  }

  private poll(now: number): void {
    this.polling = 0;
    if (!chrome.runtime?.id) {
      // The extension was reloaded or disabled; tear down this orphaned HUD.
      if (this.awake) {
        this.sleep();
      }
      this.ui.destroy();
      return;
    }
    askForActivation();
    this.readNews();
    if (this.read(this.link.pads, now)) {
      this.polling = requestAnimationFrame((next) => this.poll(next));
    }
    if (this.awake) {
      this.ui.setStatus(this.top()?.status?.() ?? null);
    }
  }

  private readNews(): void {
    for (const pads of this.link.news.splice(0)) {
      this.read(pads, performance.now());
    }
  }

  private read(pads: PadState[], now: number): boolean {
    const seconds = Math.min(0.1, Math.max(0, now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const frame = this.reader.read(pads, now, {
      deadzone: this.settings.deadzone,
      swapConfirm: this.swapsConfirm(),
    });
    if (frame && !(frame.active && !this.hasWindowFocus(now))) {
      this.handle(frame, seconds);
    }
    return frame !== null;
  }

  /** The address bar can have focus while this window is still the one in use. */
  private hasWindowFocus(now: number): boolean {
    if (document.hasFocus()) {
      return true;
    }
    if (now - this.checkedFocusAt > FOCUS_CHECK_MS) {
      this.checkedFocusAt = now;
      void ask("window-focused", {}).then((focused) => {
        this.windowFocused = focused === true;
      });
    }
    return this.windowFocused;
  }

  private handle(frame: PadFrame, seconds: number): void {
    if (frame.id !== this.padId) {
      this.padId = frame.id;
      this.restyle();
    }
    this.padIndex = frame.index;
    if (frame.chord) {
      this.togglePassthrough();
      return;
    }
    if (this.isPassthrough()) {
      if (frame.pressed.length > 0) {
        this.explainPassthrough();
      }
      return;
    }
    const now = performance.now();
    if (this.goOnClosing(frame, now)) {
      return;
    }
    if (!frame.active) {
      this.scroll(frame, seconds);
      return;
    }
    const wasAsleep = !this.awake;
    this.wake();
    this.mouse.hide();
    this.ui.hideMouse(true);
    this.reportUse();
    if (
      wasAsleep &&
      this.layers.length === 0 &&
      (frame.step || frame.pressed.some((button) => WAKING.has(button)))
    ) {
      // The first press only shows where focus is. A hold shows what is coming, so it may go on.
      for (const button of frame.pressed) {
        this.presses.press(button, now, true);
      }
      void this.act({ type: "wake" });
      return;
    }
    this.ui.nudge();
    for (const button of frame.pressed) {
      this.presses.press(button, now);
    }
    for (const button of frame.released) {
      this.presses.release(button);
    }
    this.presses.tick(now);
    if (frame.step) {
      this.step(frame.step);
    }
    this.scroll(frame, seconds);
  }

  /** Until when a button that is down may be one that closed the tab before this one. */
  private closingUntil = -Infinity;
  private closing: Button | null = null;

  /**
   * A button held since it closed the tab before this one goes on to close this one, after the same
   * wait and with the same ring to see it coming. Letting go stops it and does nothing else.
   */
  private goOnClosing({ down }: PadFrame, now: number): boolean {
    // Our own new tab is not all there until its launcher is.
    if (now < this.closingUntil && this.awake && !(this.startPage && !this.top())) {
      this.closingUntil = -Infinity;
      this.closing =
        down.find((button) => isBindable(button) && this.settings.holds[button] === "close-tab") ??
        null;
    }
    const { closing } = this;
    if (closing === null) {
      return false;
    }
    if (!down.includes(closing)) {
      this.closing = null;
      this.presses.release(closing);
      return false;
    }
    if (!this.presses.isPending(closing)) {
      // Something opened by itself while the page was settling, such as a video's controls.
      this.presses.press(closing, now, true);
    }
    this.presses.tick(now);
    return true;
  }

  private top(): Layer | undefined {
    return this.layers.at(-1);
  }

  /** Where the user is, seen through any menu that is open. */
  private situation(): Situation {
    const layer = this.layers.findLast(({ place }) => place !== undefined);
    return {
      place: layer?.place ?? "page",
      focus: this.focus,
      inFrame: this.frames.length > 1,
      player: this.player,
      isVideoPage: this.playerLayer()?.isPage === true,
    };
  }

  private playerLayer(): PlayerLayer | undefined {
    return this.layers.find((layer) => layer instanceof PlayerLayer);
  }

  private isLeaving(): boolean {
    return performance.now() - this.leftFullscreenAt < AFTER_FULLSCREEN_MS;
  }

  /** How long ago the player's state was read, in milliseconds. */
  get playerAge(): number {
    return performance.now() - this.playerReadAt;
  }

  private step({ dir, repeat, stick, aside }: NonNullable<PadFrame["step"]>): void {
    // While a move is still being worked out, repeats would only pile up.
    if (repeat && (this.busy > 0 || performance.now() < this.restUntil)) {
      return;
    }
    const layer = this.top();
    if (!repeat) {
      this.stepping = layer;
    } else if (layer?.step && layer !== this.stepping) {
      // What opened during the hold waits for a press of its own.
      return;
    }
    if (layer?.step) {
      layer.step(dir, stick, repeat, aside);
    } else {
      const started = performance.now();
      void this.act({ type: "move", dir, ...(aside ? { aside } : {}) }).then(() => {
        // The page gets as long to draw as the move took, or on a slow one it would never draw.
        const now = performance.now();
        this.restUntil = now + (now - started);
      });
    }
  }

  private scroll(frame: PadFrame, seconds: number): void {
    const layer = this.top();
    if (this.awake) {
      layer?.tick?.(frame, seconds);
    }
    if (layer && !layer.scrolls) {
      return;
    }
    const { scrollSpeed } = this.settings;
    this.fullFor = Math.max(frame.lt, frame.rt) > 0.95 ? this.fullFor + seconds : 0;
    // Rounded, because every change is a message to the frame that scrolls.
    const round = (speed: number): number => Math.round((speed * scrollSpeed) / 8) * 8;
    const x = round(stickSpeed(frame.right.x));
    const y = round(
      stickSpeed(frame.right.y) +
        triggerSpeed(frame.rt, this.fullFor) -
        triggerSpeed(frame.lt, this.fullFor),
    );
    const scrolling = x !== 0 || y !== 0;
    if (scrolling && layer?.name === "player") {
      // Scrolling away from a video on a page means being done with the remote.
      this.close(layer);
    }
    if (scrolling || this.scrolling) {
      this.scrolling = scrolling;
      this.sendScroll(Math.round(x), Math.round(y));
    }
  }

  private lastScroll = "0 0";

  /** Only changes are sent: the agent keeps going at the last speed. */
  private sendScroll(x: number, y: number): void {
    const next = `${x} ${y}`;
    if (next !== this.lastScroll) {
      this.lastScroll = next;
      const land = this.layers.length === 0;
      void this.command({ type: "scroll", x, y, land }).then(() => this.refresh());
    }
  }

  // Actions

  /** True if the layer on top did it, which then hears of the release as well. */
  private perform(deed: Deed | null | undefined): boolean {
    if (!deed) {
      return false;
    }
    if (deed === "exit-fullscreen") {
      this.leftFullscreenAt = performance.now();
    }
    if (this.top()?.perform?.(deed) === true) {
      return true;
    }
    this.performAnywhere(deed);
    return false;
  }

  private performAnywhere(deed: Deed): void {
    switch (deed) {
      case "watch":
        this.cue("open");
        void this.watchVideo();
        break;
      case "switch-off":
        this.togglePassthrough();
        break;
      case "activate":
        this.cue("select");
        void this.act({ type: "activate" });
        break;
      case "back":
        this.cue("back");
        void this.back();
        break;
      case "look-inside":
        void this.act({ type: "look-inside" });
        break;
      case "background":
        void this.act({ type: "background" });
        break;
      case "top":
        void this.act({ type: "top" });
        break;
      case "bookmark":
        void this.tab({ type: "toggle-bookmark" });
        break;
      case "launcher":
        this.cue("open");
        this.openLauncher();
        break;
      case "site-search":
        this.cue("open");
        void this.searchSite();
        break;
      case "next-region":
        void this.act({ type: "next-region" });
        break;
      case "menu":
        this.cue("open");
        void this.openMenu();
        break;
      case "cursor":
        this.cue("open");
        this.open(new CursorLayer(this));
        break;
      case "forward":
        this.went(1);
        history.forward();
        break;
      case "reload":
        location.reload();
        break;
      case "previous-tab":
        void this.tab({ type: "previous" });
        break;
      case "next-tab":
        void this.tab({ type: "next" });
        break;
      case "close-tab":
        void this.tab({ type: "close" });
        break;
      case "reopen-tab":
        void this.tab({ type: "reopen" });
        break;
      case "new-tab":
        void this.tab({ type: "new" });
        break;
      default:
        // The rest belong to a layer that has gone.
        break;
    }
  }

  /** The page's video in full screen, from wherever focus is. */
  private async watchVideo(): Promise<void> {
    // The cursor points at the page, which is about to be out of sight.
    const [lowest] = this.layers;
    if (lowest) {
      this.close(lowest);
    }
    this.openPlayer({ isPage: false, fromPage: true });
    const reply = await this.command({ type: "player", op: { type: "watch" } });
    const layer = this.playerLayer();
    if (reply?.outcome.type === "none" && layer?.fromPage) {
      this.close(layer);
      this.cue("edge");
    }
  }

  /** Closes the nearest thing that can close: overlay, frame, page, tab. */
  async back(): Promise<void> {
    const reply = await this.command({ type: "back" });
    if (reply?.outcome.type !== "none") {
      this.follow(reply);
      return;
    }
    if (this.frames.length > 1) {
      await this.leaveFrame();
      this.refresh();
      return;
    }
    if (await goBack()) {
      this.went(-1);
      return;
    }
    if ((await this.tab({ type: "return-to-opener" })) !== true) {
      this.cue("edge");
    }
  }

  private went(by: -1 | 1): void {
    void this.tab({ type: "went", by, isNew: !this.isRevisited });
  }

  private async canGoForward(): Promise<boolean> {
    return (
      ("navigation" in window && navigation.canGoForward) ||
      (this.isRevisited && (await this.tab({ type: "has-ahead" })) === true)
    );
  }

  /** Straight to the page's own search box, or the launcher where there is none. */
  private async searchSite(): Promise<void> {
    if (this.startPage) {
      this.openLauncher();
      return;
    }
    const remote = this.playerLayer();
    if (remote) {
      this.close(remote);
    }
    const before = this.top();
    const reply = await this.command({ type: "site-search" });
    if (this.top() !== before) {
      return;
    }
    if (reply?.outcome.type === "edit") {
      this.follow(reply);
    } else {
      this.openLauncher();
    }
  }

  /** Opens an overlay once its code is there, unless the user has moved on in the meantime. */
  private async withOverlays(open: (kit: OverlayKit) => void): Promise<void> {
    const before = this.top();
    const kit = await loadOverlays();
    if (kit && this.awake && this.top() === before) {
      open(kit);
    }
  }

  private openLauncher(): void {
    void this.withOverlays((kit) => {
      this.open(new LauncherLayer(this, kit, this.startPage));
    });
  }

  private async openMenu(): Promise<void> {
    const [zoom, hasForward] = await Promise.all([
      this.tab({ type: "zoom", by: 0 }),
      this.canGoForward(),
    ]);
    const { player } = this;
    const extras: Record<string, () => void> = {
      float: () => void this.command({ type: "player", op: { type: "float" } }),
      controls: () => this.openControls(),
      site: () => this.togglePassthrough(),
      settings: () => void this.tab({ type: "settings" }),
    };
    await this.withOverlays((kit) => {
      // Only what has no button of its own.
      const menu = new MenuLayer(this, kit, {
        label: "Menu",
        entries: [
          ...(hasForward ? [{ id: "forward", icon: "forward", label: "Forward" } as const] : []),
          { id: "reload", icon: "reload", label: ACTIONS.reload },
          {
            id: "zoom",
            icon: "zoom",
            label: "Zoom",
            detail: typeof zoom === "string" && zoom ? zoom : undefined,
            adjust: async (by) => {
              const next = await this.tab({ type: "zoom", by });
              return typeof next === "string" && next ? next : undefined;
            },
          },
          ...(player ? this.videoEntries(player) : []),
          { id: "controls", icon: "buttons", label: "Controls" },
          {
            id: "site",
            icon: "pad",
            label: DISABLE,
          },
          { id: "settings", icon: "settings", label: "Settings" },
        ],
        onChoose: (id) => {
          const action = ACTION_IDS.find((candidate) => candidate === id);
          if (action && action !== "none") {
            this.performAnywhere(action);
          } else {
            extras[id]?.();
          }
        },
      });
      this.open(menu);
    });
  }

  private videoEntries({ speed, floating }: PlayerState): MenuEntry[] {
    const times = (value: number): string => `${value}×`;
    return [
      {
        id: "speed",
        icon: "speed",
        label: "Speed",
        detail: times(speed),
        adjust: async (by) => {
          const reply = await this.command({ type: "player", op: { type: "speed", by } });
          return reply?.player ? times(reply.player.speed) : undefined;
        },
      },
      ...(floating === null
        ? []
        : [
            {
              id: "float",
              icon: "float" as const,
              label: "Picture in picture",
              ...(floating ? { detail: "On" } : {}),
            },
          ]),
    ];
  }

  private openControls(): void {
    void this.withOverlays((kit) => {
      const situation = this.situation();
      this.open(
        new ControlsLayer(this, kit, {
          title: placeName(situation),
          groups: controls(situation, this.settings),
          onChoose: ({ deed }) => {
            if (this.perform(deed)) {
              this.top()?.release?.("a");
            }
          },
        }),
      );
    });
  }

  /** Once open, the remote stays through going in and out of fullscreen, until the user leaves it. */
  private openPlayer(options: PlayerOptions = { isPage: false, fromPage: false }): void {
    if (this.playerLayer()) {
      return;
    }
    this.remotePage = this.player?.page ?? this.remotePage;
    // Underneath anything the user has open: a video may only now have gone fullscreen.
    this.layers.unshift(new PlayerLayer(this, options));
    this.sendScroll(0, 0);
    this.refresh();
  }

  // Commands

  /** Commands run one at a time and in order, so each sees the result of the one before. */
  command(command: AgentCommand): Promise<AgentReply | null> {
    this.busy += 1;
    const result = this.queue
      .then(() => this.send(command))
      .catch((error: unknown) => {
        // One command failing on an odd page must not stop those after it.
        reportError(error);
        return null;
      });
    this.queue = result.finally(() => {
      this.busy -= 1;
    });
    return result;
  }

  private async send(command: AgentCommand): Promise<AgentReply | null> {
    const frameId = this.frames.at(-1) ?? 0;
    let reply = await this.sendTo(frameId, command);
    if (reply === null && frameId !== 0) {
      // The frame is gone.
      this.frames = [0];
      reply = await this.agent.run({ type: "wake" });
    }
    const { outcome } = reply ?? {};
    if (outcome?.type === "enter" && command.type === "pointer") {
      const { x = 0, y = 0 } = outcome;
      reply = await this.sendTo(outcome.frameId, { ...command, x, y });
    } else if (outcome?.type === "enter") {
      reply = await this.enterFrame(
        outcome.frameId,
        command.type === "move" ? command.dir : "down",
      );
    } else if (outcome?.type === "edge" && command.type === "move" && this.frames.length > 1) {
      const outside = await this.leaveFrame(command.dir);
      reply = outside ?? reply;
    }
    this.focus = reply?.focus ?? null;
    // Inside a frame, positions are the frame's own.
    this.focusPoint = this.frames.length === 1 ? (reply?.at ?? null) : null;
    this.setPlayer(reply?.player ?? null);
    return reply;
  }

  private sendTo(frameId: number, command: AgentCommand): Promise<AgentReply | null> {
    return frameId === 0 ? this.agent.run(command) : ask("frame-command", { frameId, command });
  }

  private async enterFrame(frameId: number, dir: Direction): Promise<AgentReply | null> {
    const parent = this.frames.at(-1) ?? 0;
    await this.sendTo(parent, { type: "sleep" });
    const reply = await this.sendTo(frameId, { type: "enter", dir });
    if (reply && reply.outcome.type !== "none") {
      this.frames.push(frameId);
      return reply;
    }
    // Nothing to focus in there, such as an ad: carry on past it.
    const past = await this.sendTo(parent, { type: "move", dir });
    return past?.outcome.type === "enter" ? this.sendTo(parent, { type: "wake" }) : past;
  }

  private async leaveFrame(dir?: Direction): Promise<AgentReply | null> {
    const left = this.frames.pop() ?? 0;
    await this.sendTo(left, { type: "sleep" });
    const parent = this.frames.at(-1) ?? 0;
    const reply = await this.sendTo(parent, dir ? { type: "move", dir } : { type: "wake" });
    if (dir && reply?.outcome.type === "edge") {
      // Nothing outside that way either, so stay where we were.
      await this.sendTo(parent, { type: "sleep" });
      this.frames.push(left);
      await this.sendTo(left, { type: "wake" });
      return null;
    }
    return reply?.outcome.type === "enter"
      ? this.enterFrame(reply.outcome.frameId, dir ?? "down")
      : reply;
  }

  async act(command: AgentCommand): Promise<void> {
    const before = this.top();
    const reply = await this.command(command);
    // Something else opened in the meantime, so this answer comes too late to open anything.
    if (this.top() === before) {
      this.follow(reply);
    } else {
      this.refresh();
    }
  }

  private follow(reply: AgentReply | null): void {
    const outcome = reply?.outcome;
    switch (outcome?.type) {
      case "moved":
      case "scrolled":
        this.cue("move");
        break;
      case "edge":
        this.cue("edge");
        break;
      case "edit":
        if (this.settings.keyboard) {
          this.open(
            new KeyboardLayer(this, outcome.text, {
              apply: async (op) => {
                const typed = await this.command({ type: "text", op });
                return typed?.outcome.type === "edit" ? typed.outcome.text : null;
              },
              submitted: () => {},
            }),
          );
        }
        break;
      case "choose": {
        const { label, options, selected } = outcome;
        void this.withOverlays((kit) => {
          const entries = options.map((option, index) => ({ id: String(index), label: option }));
          this.open(
            new MenuLayer(this, kit, {
              label,
              entries,
              chosen: String(selected),
              onChoose: (id) => void this.command({ type: "choose", index: Number(id) }),
            }),
          );
        });
        break;
      }
      case "adjust":
        this.open(new AdjustLayer(this));
        break;
      case "player":
        if (!this.playerLayer()) {
          this.openPlayer();
          // A playing video is there to be paused. Feeds start theirs muted, which is not playing.
          const isPlaying = reply?.player && !reply.player.paused && !reply.player.muted;
          void this.command({ type: "player", op: { type: isPlaying ? "toggle" : "start" } });
        }
        break;
      case "open-tab":
        this.cue("select");
        void this.tab({ type: "open", url: outcome.url, background: true });
        break;
      default:
        break;
    }
    this.refresh();
  }

  tab(action: TabAction): Promise<string | boolean | null> {
    if (
      import.meta.env.MODE !== "production" &&
      isLogging() &&
      action.type !== "went" &&
      action.type !== "has-ahead" &&
      action.type !== "zoom"
    ) {
      emitLog({ weight: 1, text: `tab ${action.type}` });
    }
    return ask("tab", { action });
  }

  // Layers

  open(layer: Layer): void {
    if (import.meta.env.MODE !== "production" && isLogging()) {
      emitLog({ weight: 1, text: `layer open ${layer.name}` });
    }
    this.layers.push(layer);
    this.sendScroll(0, 0);
    this.refresh();
  }

  close(layer: Layer): void {
    const index = this.layers.indexOf(layer);
    if (index === -1) {
      return;
    }
    if (import.meta.env.MODE !== "production" && isLogging()) {
      emitLog({ weight: 1, text: `layer close ${layer.name}` });
    }
    // Whatever was opened on top of it goes too.
    for (const closed of this.layers.splice(index).reverse()) {
      closed.closed?.();
    }
    this.refresh();
  }

  isTop(layer: Layer): boolean {
    return this.top() === layer;
  }

  cue(cue: Cue): void {
    this.feedback.play(cue, this.settings, this.padIndex);
  }

  refresh(): void {
    const layer = this.top();
    for (const candidate of this.layers) {
      candidate.onTop?.(candidate === layer);
    }
    if (this.awake) {
      const isDescribed = !layer || layer.place !== undefined;
      this.ui.setPrompts(
        isDescribed ? prompts(this.situation(), this.settings) : (layer.prompts?.() ?? []),
        layer?.place === "fullscreen",
      );
    } else {
      this.ui.hide();
    }
  }

  private setPlayer(player: PlayerState | null): void {
    const before = this.player;
    this.player = player;
    this.playerReadAt = performance.now();
    const layer = this.playerLayer();
    const hasLeftFullscreen = before?.fullscreen === true && !player?.fullscreen;
    if (hasLeftFullscreen) {
      this.leftFullscreenAt = performance.now();
    }
    if (!this.awake) {
      return;
    }
    layer?.changed(before);
    if (hasLeftFullscreen && layer?.fromPage) {
      this.close(layer);
      void this.command({ type: "player", op: { type: "leave" } }).then(() => this.refresh());
      return;
    }
    if (player?.fullscreen) {
      this.openPlayer();
    } else if (layer && !player) {
      // Only what belongs to the video. The user may have something else open above it.
      for (const own of this.layers.filter(({ name }) => name.startsWith("player")).reverse()) {
        this.layers.splice(this.layers.indexOf(own), 1);
        own.closed?.();
      }
      this.refresh();
    } else if (this.layers.length === 0 && player?.remote) {
      const isPage = player.remote === "main";
      if (!isPage || this.remotePage !== player.page) {
        this.remotePage = player.page;
        this.openPlayer({ isPage, fromPage: false });
        void this.command({ type: "player", op: { type: "focus" } });
      }
    }
    if (this.top()?.name === "player") {
      this.refresh();
    }
  }

  // Waking and yielding

  /** Shows focus without a press, to carry on after navigating with the pad. */
  resume({ padId, isClosing, hasCursor }: PadSession): void {
    if (this.isPassthrough()) {
      return;
    }
    this.closingUntil = isClosing ? performance.now() + CLOSING_MS : -Infinity;
    if (this.awake) {
      this.matchCursor(hasCursor);
      return;
    }
    this.padId ||= padId;
    this.restyle();
    this.wake();
    if (this.startPage) {
      return;
    }
    this.matchCursor(hasCursor);
    // Pages often fill in after loading, so there may be nothing to focus yet.
    const attempt = (delays: number[]): void => {
      void this.command({ type: "wake" }).then((reply) => {
        this.refresh();
        const [delay, ...rest] = delays;
        if (reply?.outcome.type === "none" && this.awake && delay !== undefined) {
          setTimeout(() => attempt(rest), delay);
        }
      });
    };
    attempt([500, 1000, 2000]);
  }

  /** The cursor is a way to point, not something about one page, so it stays on across them. */
  private matchCursor(isOn: boolean): void {
    const cursor = this.layers.find((layer) => layer instanceof CursorLayer);
    if (cursor && !isOn) {
      this.close(cursor);
    } else if (isOn && !cursor && !this.startPage && this.layers.length === 0) {
      this.open(new CursorLayer(this));
    }
  }

  private wake(): void {
    if (this.awake) {
      return;
    }
    this.awake = true;
    if (!this.startPage) {
      // Whoever carries on with the cursor turns it on again right after this.
      void ask("cursor", { on: false });
    }
    this.ui.mount();
    void loadOverlays();
    this.reportedAt = -Infinity;
    this.reportUse();
    // A frame may have gone fullscreen by mouse before the pad was picked up.
    const full = document.fullscreenElement;
    const frameId = full && frameIdOf(full);
    if (frameId !== null && this.frames.length === 1) {
      this.frames.push(frameId);
    }
    if (this.startPage && this.layers.length === 0) {
      this.openLauncher();
    }
    this.refresh();
  }

  private reportedAt = -Infinity;

  /** Lets the next page or tab know that the pad is in use. */
  private reportUse(): void {
    const now = performance.now();
    if (now - this.reportedAt > REPORT_MS) {
      this.reportedAt = now;
      void ask("awake", { awake: true, padId: this.padId });
    }
  }

  /** Mouse, touch or keyboard was used: get out of the way at once. */
  yieldTo(input: "keyboard" | "pointer"): void {
    if (!this.awake) {
      return;
    }
    this.showMouse();
    const layer = this.top();
    // Our own overlays work with every kind of input. The keyboard makes way for a real one.
    if (layer instanceof KeyboardLayer && input === "keyboard") {
      this.close(layer);
    }
    if (this.layers.some(({ name }) => ["launcher", "menu", "controls"].includes(name))) {
      return;
    }
    if (layer instanceof KeyboardLayer && input === "pointer") {
      return;
    }
    this.sleep();
  }

  private showMouse(): void {
    this.mouse.show();
    this.ui.hideMouse(false);
  }

  private sleep(): void {
    this.awake = false;
    this.showMouse();
    for (const layer of this.layers.splice(0).reverse()) {
      layer.closed?.();
    }
    this.lastScroll = "0 0";
    this.scrolling = false;
    this.presses.clear();
    this.ui.hide();
    void this.command({ type: "sleep" });
    void ask("awake", { awake: false, padId: this.padId });
  }

  private isPassthrough(): boolean {
    const mode = this.startPage ? "on" : siteMode(location.hostname, this.settings.sites);
    return mode === "off" || (mode === "auto" && this.nativePad);
  }

  /** The page keeps polling the pad, so it has a use for it. */
  onNativePad(): void {
    if (this.nativePad) {
      return;
    }
    this.nativePad = true;
    this.applyMask();
    if (this.isPassthrough() && this.awake) {
      this.sleep();
      this.explainPassthrough();
    }
  }

  private explainPassthrough(): void {
    if (this.toldAboutPassthrough) {
      return;
    }
    this.toldAboutPassthrough = true;
    this.sayOff(siteMode(location.hostname, this.settings.sites) === "off");
  }

  /** `isChoice`: somebody turned it off, and not the page being a game. */
  private sayOff(isChoice: boolean): void {
    this.ui.say(
      `Handheld is disabled${isChoice ? "" : " in games"}. Hold`,
      ...this.ui.buttons(SWITCH),
      "to enable it",
    );
  }

  private togglePassthrough(): void {
    const wasPassthrough = this.isPassthrough();
    const mode = wasPassthrough
      ? this.nativePad
        ? "on"
        : "auto"
      : this.nativePad
        ? "auto"
        : "off";
    this.settings = {
      ...this.settings,
      sites: { ...this.settings.sites, [location.hostname]: mode },
    };
    void setSiteMode(location.hostname, mode);
    this.applyMask();
    this.toldAboutPassthrough = true;
    if (wasPassthrough) {
      this.wake();
      void this.act({ type: "wake" });
    } else {
      this.sleep();
      this.sayOff(true);
    }
  }

  private applyMask(): void {
    const detail = this.nativePad && !this.isPassthrough();
    document.dispatchEvent(new CustomEvent(MASK_EVENT, { detail }));
  }

  // Outside events

  updateSettings(settings: Settings): void {
    const wasPassthrough = this.isPassthrough();
    this.settings = settings;
    this.restyle();
    this.applyMask();
    if (!wasPassthrough && this.isPassthrough() && this.awake) {
      this.sleep();
    } else {
      this.refresh();
    }
  }

  onAgentEvent(frameId: number, event: AgentEvent): void {
    if (event.type === "native-pad") {
      this.onNativePad();
    } else if (event.type === "other-input") {
      this.yieldTo("pointer");
    } else if (frameId === (this.frames.at(-1) ?? 0) && this.awake) {
      if (event.type === "player") {
        this.setPlayer(event.player);
      } else {
        this.focus = event.focus;
        this.refresh();
      }
    }
  }

  private swapsConfirm(): boolean {
    const { swapConfirm } = this.settings;
    return swapConfirm === "auto" ? detectFamily(this.padId) === "nintendo" : swapConfirm === "on";
  }

  private restyle(): void {
    const { glyphs, hudScale, promptBar } = this.settings;
    const family = glyphs === "auto" ? detectFamily(this.padId) : glyphs;
    this.ui.style(family, this.swapsConfirm(), hudScale, promptBar);
  }
}
