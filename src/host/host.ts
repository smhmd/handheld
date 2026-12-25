import { type Agent } from "../agent/agent.ts";
import { frameIdOf } from "../agent/frames.ts";
import { type Button, type Direction } from "../pad/buttons.ts";
import { detectFamily, type GlyphName } from "../pad/glyphs.ts";
import { PadReader, type PadFrame } from "../pad/reader.ts";
import { ACTIONS, BINDABLE_BUTTONS, type ActionId } from "../shared/actions.ts";
import {
  ask,
  type AgentCommand,
  type AgentEvent,
  type AgentReply,
  type FocusInfo,
  type PlayerState,
  type TabAction,
  type VoiceEvent,
} from "../shared/messages.ts";
import { setSiteMode, type Settings } from "../shared/settings.ts";
import { siteMode, usesPadNatively } from "../shared/sites.ts";
import { CursorLayer } from "./cursor.ts";
import { Feedback, type Cue } from "./feedback.ts";
import { KeyboardLayer } from "./keyboard.ts";
import { LauncherLayer } from "./launcher.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { HelpLayer, MenuLayer, type MenuSection } from "./menu.ts";
import { AdjustLayer, PlayerLayer } from "./player-layer.ts";
import { Ui, type Prompt } from "./ui.ts";

const SCROLL_SPEED = 1500;
const TRIGGER_SPEED = 4200;
const FOCUS_CHECK_MS = 400;
const REPORT_MS = 15_000;
/** Tells the page-world script to hide the pad from the page, or stop hiding it. */
export const MASK_EVENT = "pad-mode:mask";

const VERBS: Record<FocusInfo["kind"], string> = {
  link: "Open",
  button: "Select",
  text: "Type",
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
export class Host implements HostApi {
  readonly ui = new Ui();
  settings: Settings;
  player: PlayerState | null = null;

  private readonly agent: Agent;
  private readonly startPage: boolean;
  private readonly reader = new PadReader(performance.now());
  private readonly feedback = new Feedback();
  private readonly layers: Layer[] = [];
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
  private busy = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private windowFocused = false;
  private checkedFocusAt = -Infinity;

  constructor({ agent, settings, startPage }: HostOptions) {
    this.agent = agent;
    this.settings = settings;
    this.startPage = startPage;
    this.nativePad = !startPage && usesPadNatively(location.host + location.pathname);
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
    addEventListener("pageshow", () => this.restartInput());
    this.startPolling();
  }

  // Input

  private restartInput(): void {
    this.reader.restart(performance.now());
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
    for (const button of frame.pressed) {
      this.press(button);
    }
    for (const button of frame.released) {
      this.release(button);
    }
    if (frame.step) {
      this.step(frame.step);
    }
    this.scroll(frame, seconds);
  }

  private top(): Layer | undefined {
    return this.layers.at(-1);
  }

  private press(button: Button): void {
    if (this.top()?.press?.(button)) {
      return;
    }
    // These two wait for release, so the takeover chord does not trigger them on the way.
    if (button !== "view" && button !== "menu") {
      this.perform(button);
    }
  }

  private release(button: Button): void {
    this.top()?.release?.(button);
    if (this.layers.length === 0 || this.top()?.scrolls || this.top()?.name.startsWith("player")) {
      if (button === "view" || button === "menu") {
        this.perform(button);
      }
    }
  }

  private step({ dir, repeat, stick }: NonNullable<PadFrame["step"]>): void {
    // While a move is still being worked out, repeats would only pile up.
    if (repeat && this.busy > 0) {
      return;
    }
    const layer = this.top();
    if (layer?.step) {
      layer.step(dir, stick);
    } else {
      void this.act({ type: "move", dir });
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
    const curve = (value: number): number => Math.sign(value) * Math.abs(value) ** 1.6;
    const x = curve(frame.right.x) * SCROLL_SPEED * scrollSpeed;
    const y =
      (curve(frame.right.y) * SCROLL_SPEED + (curve(frame.rt) - curve(frame.lt)) * TRIGGER_SPEED) *
      scrollSpeed;
    const scrolling = x !== 0 || y !== 0;
    if (scrolling || this.scrolling) {
      this.scrolling = scrolling;
      this.sendScroll(Math.round(x), Math.round(y));
    }
  }

  private lastScroll = "";

  /** Only changes are sent: the agent keeps going at the last speed. */
  private sendScroll(x: number, y: number): void {
    const next = `${x} ${y}`;
    if (next !== this.lastScroll) {
      this.lastScroll = next;
      void this.command({ type: "scroll", x, y });
    }
  }

  // Actions

  private perform(button: Button): void {
    const bindable = BINDABLE_BUTTONS.find((candidate) => candidate === button);
    if (bindable) {
      this.runAction(this.settings.bindings[bindable]);
    }
  }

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
      case "secondary":
        void this.act({ type: "secondary" });
        break;
      case "launcher":
        this.cue("open");
        this.openLauncher();
        break;
      case "site-search":
        void this.act({ type: "site-search" });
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
  private async back(): Promise<void> {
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
    if (navigation.canGoBack) {
      history.back();
      return;
    }
    if ((await this.tab({ type: "return-to-opener" })) !== true) {
      this.cue("edge");
      this.ui.toast("Nothing to go back to");
    }
  }

  private openLauncher(): void {
    const launcher = new LauncherLayer(this, { permanent: this.startPage });
    this.open(launcher);
    if (this.settings.keyboard && !this.startPage) {
      launcher.type();
    }
  }

  private async openMenu(): Promise<void> {
    const player = this.player;
    const zoom = await this.tab({ type: "zoom", by: 0 });
    const run = (action: ActionId) => () => this.runAction(action);
    const tab = (action: TabAction) => () => void this.tab(action);
    const passthrough: Record<ReturnType<typeof siteMode>, string> = {
      auto: "Automatic",
      on: "Always Pad Mode",
      off: "Passthrough",
    };
    const sections: MenuSection[] = [
      {
        title: document.title || location.hostname,
        items: [
          ...(player ? [{ label: "Player controls", run: () => this.openPlayer(false) }] : []),
          { label: "Search this site", run: run("site-search") },
          { label: "Forward", run: run("forward") },
          { label: "Reload", run: run("reload") },
          {
            label: "Zoom",
            detail: `◂ ${String(zoom ?? "")} ▸`,
            stays: true,
            run: () => {},
            adjust: async (by) => `◂ ${String(await this.tab({ type: "zoom", by }))} ▸`,
          },
          { label: "Free cursor", run: run("cursor") },
          { label: "Bookmark this page", run: tab({ type: "toggle-bookmark" }) },
        ],
      },
      {
        title: "Tabs",
        items: [
          { label: "New tab", run: run("new-tab") },
          { label: "Close tab", run: run("close-tab") },
          { label: "Reopen closed tab", run: run("reopen-tab") },
          { label: "Fullscreen window", run: tab({ type: "toggle-window-fullscreen" }) },
        ],
      },
      {
        title: "Pad Mode",
        items: [
          {
            label: "On this site",
            detail: passthrough[siteMode(location.hostname, this.settings.sites)],
            run: () => this.togglePassthrough(),
          },
          { label: "Controls", run: () => this.openHelp() },
          { label: "Settings", run: tab({ type: "settings" }) },
        ],
      },
    ];
    this.open(new MenuLayer(this, sections));
  }

  private openHelp(): void {
    const { bindings } = this.settings;
    const rows: { glyphs: GlyphName[]; label: string }[] = [
      { glyphs: ["dpad"], label: "Move focus" },
      { glyphs: ["ls"], label: "Move focus, or the free cursor" },
      { glyphs: ["rs"], label: "Scroll, or volume in a player" },
      { glyphs: ["lt", "rt"], label: "Scroll fast, or scrub in a player" },
      ...BINDABLE_BUTTONS.filter((button) => bindings[button] !== "none").map((button) => ({
        glyphs: [button],
        label: ACTIONS[bindings[button]],
      })),
      {
        glyphs: ["view", "menu"],
        label: "Hold both: give the controller to the page, or take it back",
      },
    ];
    this.open(new HelpLayer(this, rows));
  }

  private openPlayer(followsFullscreen: boolean): void {
    const current = this.layers.find((layer) => layer instanceof PlayerLayer);
    if (current) {
      current.followsFullscreen ||= followsFullscreen;
      return;
    }
    this.open(new PlayerLayer(this, followsFullscreen));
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
    this.follow(await this.command(command));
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
        const items = outcome.options.map((label, index) => ({
          label,
          detail: index === outcome.selected ? "✓" : "",
          run: () => void this.command({ type: "choose", index }),
        }));
        this.open(new MenuLayer(this, [{ title: outcome.label, items }], outcome.selected));
        break;
      }
      case "adjust":
        this.open(new AdjustLayer(this));
        break;
      case "player":
        if (!this.layers.some((layer) => layer.name === "player")) {
          this.openPlayer(false);
          if (reply?.player?.paused) {
            void this.command({ type: "player", op: { type: "toggle" } });
          }
        }
        break;
      case "open-tab":
        this.cue("select");
        this.ui.toast("Opened in background");
        void this.tab({ type: "open", url: outcome.url, background: true });
        break;
      default:
        break;
    }
    this.refresh();
  }

  tab(action: TabAction): Promise<string | boolean | null> {
    return ask("tab", { action });
  }

  // Layers

  open(layer: Layer): void {
    this.layers.push(layer);
    this.sendScroll(0, 0);
    this.refresh();
  }

  close(layer: Layer): void {
    const index = this.layers.indexOf(layer);
    if (index === -1) {
      return;
    }
    // Whatever was opened on top of it goes too.
    for (const closed of this.layers.splice(index).reverse()) {
      closed.closed?.();
    }
    this.refresh();
  }

  cue(cue: Cue): void {
    this.feedback.play(cue, this.settings, this.padIndex);
  }

  refresh(): void {
    const layer = this.top();
    const prompts = layer ? layer.prompts() : this.pagePrompts();
    this.ui.setPlayer(layer?.name === "player" ? this.player : null);
    this.ui.setPrompts(prompts);
    if (prompts.length === 0) {
      this.ui.hide();
    } else if (this.awake) {
      this.ui.nudge();
    }
  }

  private pagePrompts(): Prompt[] {
    const { bindings } = this.settings;
    const prompts: Prompt[] = [];
    const add = (action: ActionId, label: string): void => {
      const button = BINDABLE_BUTTONS.find((candidate) => bindings[candidate] === action);
      if (button) {
        prompts.push({ glyphs: [button], label });
      }
    };
    if (this.focus) {
      add("activate", VERBS[this.focus.kind]);
    }
    add("back", "Back");
    if (this.focus?.kind === "link") {
      add("secondary", "New tab");
    }
    add("launcher", "Search");
    if (bindings.lb === "previous-tab" && bindings.rb === "next-tab") {
      prompts.push({ glyphs: ["lb", "rb"], label: "Tabs" });
    }
    add("menu", "Menu");
    return prompts;
  }

  private setPlayer(player: PlayerState | null): void {
    this.player = player;
    const layer = this.layers.find((candidate) => candidate instanceof PlayerLayer);
    if (player?.fullscreen) {
      this.openPlayer(true);
    } else if (layer && (!player || layer.followsFullscreen)) {
      this.close(layer);
    }
    if (this.top()?.name === "player") {
      this.ui.setPlayer(player);
      this.ui.setPrompts(this.top()?.prompts() ?? []);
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
    if (this.layers.some(({ name }) => name === "launcher" || name === "menu" || name === "help")) {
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
    this.lastScroll = "";
    this.scrolling = false;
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
    this.ui.toast(
      "This page has the controller. Hold",
      this.ui.glyph("view"),
      this.ui.glyph("menu"),
      "for Pad Mode",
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
      this.ui.toast("Pad Mode is on");
    } else {
      this.sleep();
      this.ui.toast(
        "Controller handed to the page. Hold",
        this.ui.glyph("view"),
        this.ui.glyph("menu"),
        "to take it back",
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

  onVoice(event: VoiceEvent): void {
    this.top()?.voice?.(event);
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
