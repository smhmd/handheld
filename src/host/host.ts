import { type Agent } from "../agent/agent.ts";
import { frameIdOf } from "../agent/frames.ts";
import { MousePointer } from "../agent/mouse.ts";
import { type MenuEntry, type OverlayKit } from "../overlays/kit.ts";
import { type Button, type Direction } from "../pad/buttons.ts";
import { detectFamily } from "../pad/glyphs.ts";
import { type PadFrame } from "../pad/reader.ts";
import { type Cue } from "../session/feedback.ts";
import { type Filling } from "../session/presses.ts";
import {
  ACTION_IDS,
  type ActionId,
  ACTIONS,
  isBindable,
  isBrowserAction,
} from "../shared/actions.ts";
import { emitLog, isLogging, watchLogRecording } from "../shared/log-client.ts";
import {
  ask,
  type AgentCommand,
  type AgentEvent,
  type AgentReply,
  type Analog,
  type FocusInfo,
  type PlayerState,
  type TabAction,
  type ToPage,
} from "../shared/messages.ts";
import { setSiteMode, type Settings } from "../shared/settings.ts";
import { siteMode } from "../shared/sites.ts";
import {
  controlOf,
  controls,
  type Deed,
  type Meaning,
  meaningOf,
  placeName,
  prompts,
  type Situation,
  DISABLE,
  SWITCH,
} from "./controls.ts";
import { CursorLayer } from "./cursor.ts";
import { KeyboardLayer } from "./keyboard.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { type Link } from "./link.ts";
import { ControlsLayer, LauncherLayer, loadOverlays, MenuLayer } from "./overlay-layers.ts";
import { AdjustLayer, PlayerLayer, type PlayerOptions } from "./player-layer.ts";
import { stickSpeed, triggerSpeed } from "./speed.ts";
import { Ui } from "./ui.ts";

/** Tells the page-world script to hide the pad from the page, or stop hiding it. */
export const MASK_EVENT = "handheld:mask";

/** By then a page that is being left has heard of it. */
const LEAVE_MS = 400;

/** Whoever has not answered by then may never, and nobody's next press waits for that. */
const ANSWER_MS = 3000;

/** After leaving full screen, a second press of B must not leave the page as well. */
const AFTER_FULLSCREEN_MS = 500;
const AT_REST: Analog = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 }, lt: 0, rt: 0 };

export interface HostOptions {
  agent: Agent;
  link: Link;
  settings: Settings;
  /** The page is known to use the controller itself. */
  isNative: boolean;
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
  private leftFullscreenAt = -Infinity;
  focusPoint: { x: number; y: number } | null = null;

  private readonly agent: Agent;
  private readonly link: Link;
  private readonly startPage: boolean;
  private readonly mouse = new MousePointer();
  private readonly layers: Layer[] = [];
  /** What was open when each button went down. A press belongs to that, and to nothing that opened since. */
  private readonly downs = new Map<Button, { layer: Layer | undefined; isUsed: boolean }>();
  private analog = AT_REST;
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
  private canSearch = false;
  private focus: FocusInfo | null = null;
  awake = false;
  private nativePad = false;
  private toldAboutPassthrough = false;
  private padId = "";
  private frame = 0;
  private lastFrame = 0;
  private scrolling = false;
  private fullFor = 0;
  private busy = 0;
  private restUntil = 0;
  private queue: Promise<unknown> = Promise.resolve();

  constructor({ agent, link, settings, isNative, startPage }: HostOptions) {
    this.agent = agent;
    this.link = link;
    this.settings = settings;
    this.startPage = startPage;
    this.nativePad = isNative;
    watchLogRecording();
    this.restyle();
    this.applyMask();
    addEventListener("pageshow", ({ persisted }) => {
      this.isRevisited ||= persisted;
    });
    if ("navigation" in window) {
      navigation.addEventListener("currententrychange", ({ navigationType }) => {
        if (navigationType === "push") {
          this.isRevisited = false;
        }
      });
    }
  }

  // Input

  /** What the session has to say, which it only says to the page in front. */
  receive(message: ToPage): void {
    switch (message.type) {
      case "state":
        if (message.isAwake) {
          this.resume(message);
        } else {
          this.sleep();
        }
        break;
      case "away":
        this.downs.clear();
        this.analog = AT_REST;
        this.ui.endHold(false);
        break;
      case "switch":
        this.meetPad(message.padId);
        this.togglePassthrough();
        break;
      case "unheard":
        this.meetPad(message.padId);
        this.explainPassthrough();
        break;
      default:
        if (this.awake) {
          this.handle(message);
        }
        break;
    }
  }

  private handle(
    message: Exclude<ToPage, { type: "state" | "away" | "switch" | "unheard" }>,
  ): void {
    this.hideMouse();
    switch (message.type) {
      case "down":
        askForActivation();
        this.ui.nudge();
        this.downs.set(message.button, { layer: this.top(), isUsed: false });
        break;
      case "tap": {
        const down = this.downs.get(message.button);
        if (down && down.layer === this.top()) {
          down.isUsed = this.tap(message.button, down.layer);
        }
        break;
      }
      case "up": {
        const down = this.downs.get(message.button);
        this.downs.delete(message.button);
        if (down?.isUsed && down.layer && this.layers.includes(down.layer)) {
          down.layer.release?.(message.button);
        }
        break;
      }
      case "step":
        this.ui.nudge();
        this.step(message.step);
        break;
      case "analog":
        ({ analog: this.analog } = message);
        break;
      case "hold":
        this.showHold(message.filling);
        break;
      case "hold-end":
        this.ui.endHold(message.isDone);
        break;
      case "do":
        this.hold(message.action);
        break;
      default:
        break;
    }
  }

  /** True if the layer on top used it, which then hears of the release as well. */
  private tap(button: Button, layer: Layer | undefined): boolean {
    if (layer?.press?.(button) === true) {
      return true;
    }
    if (!isBindable(button) || (this.settings.taps[button] === "back" && this.isLeaving())) {
      return false;
    }
    return this.perform(controlOf(button, this.situation(), this.settings).tap?.deed);
  }

  /** What holding does here. Over a menu or the keyboard, the page is out of reach. */
  private heldFor(action: ActionId): Meaning | null {
    const layer = this.top();
    const isCovered = layer !== undefined && layer.place === undefined;
    if (isCovered && !isBrowserAction(action)) {
      const isOpen = this.layers.some(({ name }) => name === "launcher");
      return action === "launcher" && !isOpen
        ? meaningOf(action, this.situation())
        : (layer.heldFor?.(action) ?? null);
    }
    return meaningOf(action, this.situation());
  }

  private showHold({ button, action, ms }: Filling): void {
    const label = this.heldFor(action)?.label;
    if (label !== undefined) {
      this.ui.showHold(button, label, ms);
    }
  }

  private hold(action: ActionId): void {
    const meaning = this.heldFor(action);
    if (!meaning) {
      return;
    }
    this.cue("select");
    if (this.top()?.heldFor?.(action)) {
      this.perform(meaning.deed);
      return;
    }
    for (let layer = this.top(); layer && layer.place === undefined; layer = this.top()) {
      this.close(layer);
    }
    this.perform(meaning.deed);
  }

  private meetPad(id: string): void {
    if (id !== this.padId) {
      this.padId = id;
      this.restyle();
    }
  }

  /** What goes on between presses, for as long as the pad is in use. */
  private run(now: number): void {
    const seconds = Math.min(0.1, Math.max(0, now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (this.awake && !chrome.runtime?.id) {
      // The extension was reloaded or turned off, which nothing tells a page.
      this.sleep();
      this.ui.destroy();
    }
    if (!this.awake) {
      this.frame = 0;
      return;
    }
    this.frame = requestAnimationFrame((next) => this.run(next));
    askForActivation();
    this.scroll(this.analog, seconds);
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
      canSearch: this.canSearch,
      isVideoPage: this.playerLayer()?.isPage === true,
    };
  }

  private playerLayer(): PlayerLayer | undefined {
    return this.layers.find((layer) => layer instanceof PlayerLayer);
  }

  private isLeaving(): boolean {
    return performance.now() - this.leftFullscreenAt < AFTER_FULLSCREEN_MS;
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

  private scroll(frame: Analog, seconds: number): void {
    const layer = this.top();
    layer?.tick?.(frame, seconds);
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
      case "player-buttons":
        this.openPlayer();
        this.playerLayer()?.perform(deed);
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
    if (this.top() === before) {
      this.follow(reply);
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
      watch: () => void this.watchVideo(),
      captions: () => void this.command({ type: "player", op: { type: "captions" } }),
      mute: () =>
        void this.command({
          type: "player",
          op: player?.muted ? { type: "start" } : { type: "volume", by: -1 },
        }),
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

  private videoEntries({ speed, floating, muted, watchable }: PlayerState): MenuEntry[] {
    const times = (value: number): string => `${value}×`;
    return [
      ...(watchable && !this.playerLayer()
        ? [{ id: "watch", icon: "play" as const, label: "Video in full screen" }]
        : []),
      { id: "captions", icon: "captions", label: "Captions" },
      { id: "mute", icon: "sound", label: muted ? "Unmute" : "Mute" },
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
    this.canSearch = reply?.canSearch ?? false;
    this.setPlayer(reply?.player ?? null);
    return reply;
  }

  private sendTo(frameId: number, command: AgentCommand): Promise<AgentReply | null> {
    const answer =
      frameId === 0 ? this.agent.run(command) : ask("frame-command", { frameId, command });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(null), ANSWER_MS);
      answer.then(resolve, reject).finally(() => clearTimeout(timer));
    });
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

  noteCursor(isOn: boolean): void {
    this.link.send({ type: "cursor", isOn });
  }

  isTop(layer: Layer): boolean {
    return this.top() === layer;
  }

  cue(cue: Cue): void {
    this.link.send({ type: "cue", cue });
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
    const layer = this.playerLayer();
    const hasLeftFullscreen = before?.fullscreen === true && !player?.fullscreen;
    if (hasLeftFullscreen) {
      this.leftFullscreenAt = performance.now();
    }
    if (!this.awake) {
      return;
    }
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

  /** In front, with the pad in use: shows focus without a press. */
  private resume({ padId, hasCursor, filling }: ToPage & { type: "state" }): void {
    if (this.isPassthrough()) {
      return;
    }
    this.meetPad(padId);
    const wasAwake = this.awake;
    this.wake();
    this.hideMouse();
    if (filling) {
      this.showHold(filling);
    }
    if (this.startPage) {
      return;
    }
    this.matchCursor(hasCursor);
    if (wasAwake) {
      return;
    }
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
    this.ui.mount();
    void loadOverlays();
    this.lastFrame = performance.now();
    if (this.frame === 0) {
      this.frame = requestAnimationFrame((now) => this.run(now));
    }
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
    this.link.send({ type: "asleep" });
  }

  private hideMouse(): void {
    this.mouse.hide();
    this.ui.hideMouse(true);
  }

  private showMouse(): void {
    this.mouse.show();
    this.ui.hideMouse(false);
  }

  private sleep(): void {
    if (!this.awake) {
      return;
    }
    this.awake = false;
    this.analog = AT_REST;
    this.downs.clear();
    this.showMouse();
    for (const layer of this.layers.splice(0).reverse()) {
      layer.closed?.();
    }
    this.lastScroll = "0 0";
    this.scrolling = false;
    this.ui.hide();
    void this.command({ type: "sleep" });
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

  /** Firefox only: elsewhere, no site can keep the controller from us. */
  explainBlocked(): void {
    if (this.toldAboutPassthrough) {
      return;
    }
    this.toldAboutPassthrough = true;
    this.ui.say("This site blocks controllers. Use the mouse, a touch or the keyboard here.");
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
    if (!wasPassthrough) {
      this.sleep();
      this.sayOff(true);
    }
  }

  private applyMask(): void {
    this.link.yields = this.isPassthrough();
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
    } else if (event.type === "sound-needs-click") {
      this.ui.say("Click or touch this page once to hear it. This site blocks controllers.");
    } else if (frameId === (this.frames.at(-1) ?? 0) && this.awake) {
      if (event.type === "player") {
        this.setPlayer(event.player);
      } else {
        this.focus = event.focus;
        this.canSearch = event.canSearch;
        this.refresh();
      }
    }
  }

  private swapsConfirm(): boolean {
    const { swapConfirm } = this.settings;
    return swapConfirm === "auto" ? detectFamily(this.padId) === "nintendo" : swapConfirm === "on";
  }

  get hasCursor(): boolean {
    return this.layers.some((layer) => layer instanceof CursorLayer);
  }

  private restyle(): void {
    const { glyphs, hudScale, promptBar } = this.settings;
    const family = glyphs === "auto" ? detectFamily(this.padId) : glyphs;
    this.ui.style(family, this.swapsConfirm(), hudScale, promptBar);
  }
}
