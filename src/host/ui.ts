import { HOST_TAG } from "../agent/dom.ts";
import { type GlyphName, glyphLabel, type PadFamily, physicalButton } from "../pad/glyphs.ts";
import { type PlayerState } from "../shared/messages.ts";
import { HOST_STYLES } from "./styles.ts";

type Child = Node | string;

export function h(className: string, ...children: Child[]): HTMLDivElement {
  const element = document.createElement("div");
  element.className = className;
  element.append(...children);
  return element;
}

export interface Prompt {
  glyphs: GlyphName[];
  label: string;
}

const IDLE_MS = 4000;
const PLAYER_IDLE_MS = 2500;
const TOAST_MS = 2600;
const WIDE = new Set(["lb", "rb", "lt", "rt", "view", "menu", "l3", "r3"]);

export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const pad = (value: number): string => String(value).padStart(2, "0");
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(whole % 60)}`
    : `${minutes}:${pad(whole % 60)}`;
}

/** Everything Pad Mode draws in the top frame except the focus ring. */
export class Ui {
  readonly layer = h("layer");
  private readonly host = document.createElement(HOST_TAG);
  private readonly root = this.host.attachShadow({ mode: "closed" });
  private readonly bar = h("bar");
  private readonly prompts = h("prompts");
  private readonly played = h("");
  private readonly fill = h("fill");
  private readonly total = h("");
  private readonly toastBox = h("toast");
  private readonly cursor = h("cursor");
  private dialog: HTMLDialogElement | null = null;
  private family: PadFamily = "xbox";
  private swapped = false;
  private idle = 0;
  private toastTimer = 0;
  private showsPlayer = false;
  private barEnabled = true;
  /** Keys pressed while one of our own fields has focus. Return true if used. */
  onKey: ((key: string) => boolean) | null = null;
  onInput: (() => void) | null = null;

  constructor() {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(HOST_STYLES);
    this.root.adoptedStyleSheets = [sheet];
    this.layer.popover = "manual";
    const timeline = h("timeline", this.played, h("track", this.fill), this.total);
    this.bar.append(timeline, this.prompts);
    this.layer.append(this.bar, this.toastBox, this.cursor);
    this.root.append(this.layer);
    this.isolateKeys();
    for (const type of ["toggle", "fullscreenchange"]) {
      document.addEventListener(
        type,
        (event) => {
          if (event.target !== this.host) {
            this.raise();
          }
        },
        true,
      );
    }
  }

  style(family: PadFamily, swapped: boolean, scale: number, barEnabled: boolean): void {
    this.family = family;
    this.swapped = swapped;
    this.barEnabled = barEnabled;
    this.host.style.setProperty("--scale", String(scale));
    for (const element of [this.layer, this.dialog]) {
      element?.style.setProperty("--u", `${scale}px`);
    }
    this.layer.classList.remove("xbox", "playstation", "nintendo");
    this.layer.classList.add(family);
  }

  mount(): void {
    if (!this.host.isConnected) {
      document.documentElement.append(this.host);
    }
    if (!this.layer.matches(":popover-open")) {
      this.layer.showPopover();
    }
  }

  raise(): void {
    if (this.host.isConnected && this.layer.matches(":popover-open")) {
      this.layer.hidePopover();
      this.layer.showPopover();
    }
  }

  glyph(name: GlyphName): HTMLElement {
    const label = glyphLabel(name, this.family, this.swapped);
    const wide = WIDE.has(name) || label.length > 2 ? " wide" : "";
    return h(`glyph g-${physicalButton(name, this.swapped)}${wide}`, label);
  }

  setPrompts(prompts: Prompt[]): void {
    this.prompts.replaceChildren(
      ...prompts.map(({ glyphs, label }) =>
        h("prompt", ...glyphs.map((glyph) => this.glyph(glyph)), label),
      ),
    );
  }

  setPlayer(player: PlayerState | null): void {
    this.showsPlayer = player !== null;
    this.bar.classList.toggle("player", player !== null);
    if (player) {
      const { time, duration } = player;
      this.played.textContent = `${player.paused ? "❚❚" : "▶"} ${formatTime(time)}`;
      this.total.textContent = duration === null ? "LIVE" : formatTime(duration);
      this.fill.style.width = duration ? `${Math.min(100, (time / duration) * 100)}%` : "100%";
    }
  }

  /** Shows the prompt bar, which fades by itself. */
  nudge(): void {
    if (!this.barEnabled && !this.showsPlayer) {
      this.bar.classList.remove("on");
      return;
    }
    this.mount();
    this.bar.classList.add("on");
    clearTimeout(this.idle);
    this.idle = window.setTimeout(
      () => this.bar.classList.remove("on"),
      this.showsPlayer ? PLAYER_IDLE_MS : IDLE_MS,
    );
  }

  toast(...content: Child[]): void {
    this.mount();
    this.toastBox.replaceChildren(...content);
    this.toastBox.classList.add("on");
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastBox.classList.remove("on"), TOAST_MS);
  }

  moveCursor(x: number, y: number, state: { over: boolean; down: boolean }): void {
    this.mount();
    this.cursor.className = `cursor on${state.over ? " over" : ""}${state.down ? " down" : ""}`;
    this.cursor.style.transform = `translate(${x}px, ${y}px)`;
  }

  hideCursor(): void {
    this.cursor.className = "cursor";
  }

  /** A modal dialog, so its fields can take focus even over a fullscreen or modal page. */
  openDialog(content: HTMLElement): void {
    this.closeDialog();
    this.mount();
    const dialog = document.createElement("dialog");
    dialog.className = "layer";
    dialog.style.setProperty("--u", this.layer.style.getPropertyValue("--u"));
    dialog.append(content);
    dialog.addEventListener("cancel", (event) => event.preventDefault());
    this.root.append(dialog);
    this.dialog = dialog;
    dialog.showModal();
    this.raise();
  }

  closeDialog(): void {
    this.dialog?.close();
    this.dialog?.remove();
    this.dialog = null;
  }

  hide(): void {
    this.bar.classList.remove("on");
    this.hideCursor();
  }

  owns(event: Event): boolean {
    return event.target === this.host;
  }

  /** Typing in our own fields must not trigger the page's shortcuts or focus traps. */
  private isolateKeys(): void {
    const types = ["keydown", "keypress", "keyup", "beforeinput", "input", "focusin", "focusout"];
    for (const type of types) {
      addEventListener(
        type,
        (event) => {
          if (!this.owns(event)) {
            return;
          }
          event.stopImmediatePropagation();
          if (event instanceof KeyboardEvent && type === "keydown" && this.onKey?.(event.key)) {
            event.preventDefault();
          }
          if (type === "input") {
            this.onInput?.();
          }
        },
        true,
      );
    }
  }
}
