import { type Agent } from "../agent/agent.ts";
import { frameIdOf } from "../agent/frames.ts";
import { type OverlayKit } from "../overlays/kit.ts";
import { type Button, type Direction } from "../pad/buttons.ts";
import { detectFamily } from "../pad/glyphs.ts";
import { PadReader, type PadFrame } from "../pad/reader.ts";
import {
  ACTION_IDS,
  ACTIONS,
  BINDABLE_BUTTONS,
  isBindable,
  type ActionId,
} from "../shared/actions.ts";
import { emitLog, isLogging, watchLogRecording } from "../shared/log-client.ts";
import {
  ask,
  type AgentCommand,
  type AgentEvent,
  type AgentReply,
  type FocusInfo,
  type PlayerState,
  type TabAction,
} from "../shared/messages.ts";
import { setSiteMode, type Settings, type SiteMode } from "../shared/settings.ts";
import { siteMode, usesPadNatively } from "../shared/sites.ts";
import { CursorLayer } from "./cursor.ts";
import { Feedback, type Cue } from "./feedback.ts";
import { KeyboardLayer } from "./keyboard.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { LauncherLayer, loadOverlays, MenuLayer } from "./overlay-layers.ts";
import { AdjustLayer, PlayerLayer } from "./player-layer.ts";
import { stickSpeed, triggerSpeed } from "./speed.ts";
import { Ui, type Prompt } from "./ui.ts";

const FOCUS_CHECK_MS = 400;
const REPORT_MS = 15_000;
/** Tells the page-world script to hide the pad from the page, or stop hiding it. */
export const MASK_EVENT = "handheld:mask";

/** Long enough that a slow tap is never taken for one. */
const HOLD_MS = 800;
/** Closing costs something, so it asks for more. */
const CLOSE_HOLD_MS = 1300;
const HOLD_SHOWS_MS = 200;
/** By then a page that is being left has heard of it. */
const LEAVE_MS = 400;

interface Press {
  layer: Layer | undefined;
  since: number;
  /** The layer took it, and gets the release too. */
  used: boolean;
  /** Acted on already, as a tap or a hold. */
  done: boolean;
}

const VERBS: Record<FocusInfo["kind"], string> = {
  link: "Open",
  button: "Select",
  text: "Type",
  "text-block": "Look inside",
  toggle: "Toggle",
  select: "Choose",
  slider: "Adjust",
  player: "Play",
  frame: "Enter",
};

export interface HostOptions {
  agent: Agent;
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

export class Host implements HostApi {
  readonly ui = new Ui(async () => (await loadOverlays())?.glyph ?? null);
  settings: Settings;
  player: PlayerState | null = null;
  focusPoint: { x: number; y: number } | null = null;

  private readonly agent: Agent;
  private readonly startPage: boolean;
  private readonly reader = new PadReader(0);
  private readonly feedback = new Feedback();
  private readonly layers: Layer[] = [];
  /** What was on top when each button went down, and whether it used the press. */
  private readonly presses = new Map<Button, Press>();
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

  constructor({ agent, settings, startPage }: HostOptions) {
    this.agent = agent;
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
      this.resume(padId);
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
    this.reader.restart(performance.now());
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
    const seconds = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    let frame: PadFrame | null = null;
    try {
      frame = this.reader.read(navigator.getGamepads(), now, {
        deadzone: this.settings.deadzone,
        swapConfirm: this.swapsConfirm(),
      });
    } catch {
      // The page's permissions policy blocks the Gamepad API. There is nothing to poll.
      return;
    }
    if (!frame) {
      // No pad: stop until gamepadconnected, so pages cost nothing without one.
      return;
    }
    this.polling = requestAnimationFrame((next) => this.poll(next));
    if (frame.active && !this.hasWindowFocus(now)) {
      return;
    }
    this.handle(frame, seconds);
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
    if (!frame.active) {
      this.scroll(frame, seconds);
      return;
    }
    const wasAsleep = !this.awake;
    this.wake();
    this.reportUse();
    if (wasAsleep && this.layers.length === 0 && (frame.step || frame.pressed.includes("a"))) {
      // The first press only shows where focus is.
      void this.act({ type: "wake" });
      return;
    }
    this.ui.nudge();
    const now = performance.now();
    for (const button of frame.pressed) {
      this.press(button, now);
    }
    for (const button of frame.released) {
      this.release(button);
    }
    this.checkHolds(now);
    if (frame.step) {
      this.step(frame.step);
    }
    this.scroll(frame, seconds);
  }

  private top(): Layer | undefined {
    return this.layers.at(-1);
  }

  private press(button: Button, now: number): void {
    const layer = this.top();
    const press: Press = { layer, since: now, used: false, done: true };
    this.presses.set(button, press);
    // View and Menu wait even without a hold, so the takeover chord does not trigger them.
    const waits = this.holdOf(button) !== null || button === "view" || button === "menu";
    if (waits && (!layer || layer.holds)) {
      press.done = false;
    } else {
      this.tap(button, press);
    }
  }

  private tap(button: Button, press: Press): void {
    press.done = true;
    press.used = press.layer?.press?.(button) === true;
    if (!press.used && isBindable(button)) {
      this.runAction(this.settings.taps[button]);
    }
  }

  private holdOf(button: Button): ActionId | null {
    const action = isBindable(button) ? this.settings.holds[button] : "none";
    return action === "none" ? null : action;
  }

  /** Fires holds without waiting for release, showing them coming first. */
  private checkHolds(now: number): void {
    const waiting = [...this.presses].filter(([, press]) => !press.done);
    const isChord = ["view", "menu"].every((name) => waiting.some(([button]) => button === name));
    for (const [button, press] of waiting) {
      if (isChord || this.top() !== press.layer) {
        press.done = true;
        this.ui.endHold(false);
        continue;
      }
      const action = this.holdOf(button);
      if (!action) {
        continue;
      }
      const limit = action === "close-tab" ? CLOSE_HOLD_MS : HOLD_MS;
      const held = now - press.since;
      if (held >= limit) {
        press.done = true;
        this.ui.endHold(true);
        this.cue("select");
        this.runAction(action);
      } else if (held >= HOLD_SHOWS_MS) {
        this.ui.showHold(button, ACTIONS[action], limit - HOLD_SHOWS_MS);
      }
    }
  }

  /** A release belongs to what was on top for the press, and to nothing that opened since. */
  private release(button: Button): void {
    const press = this.presses.get(button);
    this.presses.delete(button);
    if (!press) {
      return;
    }
    if (!press.done) {
      this.ui.endHold(false);
      if (this.top() === press.layer) {
        this.tap(button, press);
      }
    }
    if (press.used && press.layer && this.layers.includes(press.layer)) {
      press.layer.release?.(button);
    }
  }

  private step({ dir, repeat, stick }: NonNullable<PadFrame["step"]>): void {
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
      layer.step(dir, stick);
    } else {
      const started = performance.now();
      void this.act({ type: "move", dir }).then(() => {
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

  private runAction(action: ActionId): void {
    switch (action) {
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
      case "none":
        break;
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
    const remote = this.layers.find((layer) => layer instanceof PlayerLayer);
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
    const modes: Record<SiteMode, string> = {
      auto: "Auto",
      on: "Handheld",
      off: "Page",
    };
    const extras: Record<string, () => void> = {
      site: () => this.togglePassthrough(),
      settings: () => void this.tab({ type: "settings" }),
    };
    await this.withOverlays((kit) => {
      // Only what has no button of its own.
      const menu = new MenuLayer(this, kit, {
        label: "Menu",
        entries: [
          ...(hasForward ? [{ id: "forward", icon: "forward", label: "Forward" } as const] : []),
          { id: "reload", icon: "reload", label: "Reload" },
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
          {
            id: "site",
            icon: "pad",
            label: "Controller",
            detail: modes[siteMode(location.hostname, this.settings.sites)],
          },
          { id: "settings", icon: "settings", label: "Settings" },
        ],
        onChoose: (id) => {
          const action = ACTION_IDS.find((candidate) => candidate === id);
          if (action) {
            this.runAction(action);
          } else {
            extras[id]?.();
          }
        },
      });
      this.open(menu);
    });
  }

  /** Once open, the remote stays through going in and out of fullscreen, until the user leaves it. */
  private openPlayer(isPage = false): void {
    if (this.layers.some((layer) => layer instanceof PlayerLayer)) {
      return;
    }
    this.remotePage = this.player?.page ?? this.remotePage;
    // Underneath anything the user has open: a video may only now have gone fullscreen.
    this.layers.unshift(new PlayerLayer(this, isPage));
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
        if (!this.layers.some((layer) => layer.name === "player")) {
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
    const prompts = layer ? layer.prompts() : this.pagePrompts();
    if (this.awake) {
      this.ui.setPrompts(prompts, layer?.name === "player" && this.player?.fullscreen === true);
    } else {
      this.ui.hide();
    }
  }

  private pagePrompts(): Prompt[] {
    const { taps } = this.settings;
    const prompts: Prompt[] = [];
    const add = (action: ActionId, label: string): void => {
      const button = BINDABLE_BUTTONS.find((candidate) => taps[candidate] === action);
      if (button) {
        prompts.push({ glyphs: [button], label });
      }
    };
    // Only what changes with the focus, and how to find the rest. The menu lists every button.
    if (this.focus) {
      add("activate", VERBS[this.focus.kind]);
      if (this.focus.inside) {
        add("back", "Step out");
      } else if (this.focus.more) {
        add("look-inside", "Look inside");
      }
    }
    add("site-search", "Search");
    add("menu", "Menu");
    return prompts;
  }

  private setPlayer(player: PlayerState | null): void {
    this.player = player;
    const layer = this.layers.find((candidate) => candidate instanceof PlayerLayer);
    if (!this.awake) {
      return;
    }
    if (player?.fullscreen) {
      this.openPlayer();
    } else if (layer && !player) {
      // Only what belongs to the video. The user may have something else open above it.
      for (const own of this.layers.filter(({ name }) => name.startsWith("player"))) {
        this.layers.splice(this.layers.indexOf(own), 1);
      }
      this.refresh();
    } else if (this.layers.length === 0 && player?.remote) {
      const isPage = player.remote === "main";
      if (!isPage || this.remotePage !== player.page) {
        this.remotePage = player.page;
        this.openPlayer(isPage);
        void this.command({ type: "player", op: { type: "focus" } });
      }
    }
    if (this.top()?.name === "player") {
      this.refresh();
    }
  }

  // Waking and yielding

  /** Shows focus without a press, to carry on after navigating with the pad. */
  resume(padId: string): void {
    if (this.awake || this.isPassthrough()) {
      return;
    }
    this.padId ||= padId;
    this.restyle();
    this.wake();
    if (this.startPage) {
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

  private wake(): void {
    if (this.awake) {
      return;
    }
    this.awake = true;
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
    const layer = this.top();
    // Our own overlays work with every kind of input. The keyboard makes way for a real one.
    if (layer instanceof KeyboardLayer && input === "keyboard") {
      this.close(layer);
    }
    if (this.layers.some(({ name }) => name === "launcher" || name === "menu")) {
      return;
    }
    if (layer instanceof KeyboardLayer && input === "pointer") {
      return;
    }
    this.sleep();
  }

  private sleep(): void {
    this.awake = false;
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
    this.ui.say(
      "This page has the controller. Hold",
      this.ui.glyph("view"),
      this.ui.glyph("menu"),
      "to take it",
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
      this.ui.say(
        "This page has the controller. Hold",
        this.ui.glyph("view"),
        this.ui.glyph("menu"),
        "to take it",
      );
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
