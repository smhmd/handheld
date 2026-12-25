import { HOST_TAG } from "../agent/dom.ts";
import { glyphArt } from "../pad/glyph-art.ts";
import { type GlyphName, type PadFamily } from "../pad/glyphs.ts";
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

/** How a dialog takes a real keyboard. */
export interface DialogInput {
  /** Return true if the key was used. */
  onKey?: (key: string) => boolean;
  onInput?: () => void;
}

/** Prompts are a reminder, not a fixture. */
const IDLE_MS = 2500;
/** After a pause this long, the reminder is worth repeating. */
const FORGOTTEN_MS = 20_000;
const TOAST_MS = 2600;
/** Everything Pad Mode draws in the top frame except the focus ring. */
export class Ui {
  readonly layer = h("layer");
  private readonly host = document.createElement(HOST_TAG);
  private readonly root = this.host.attachShadow({ mode: "closed" });
  private readonly bar = h("bar");
  private readonly prompts = h("prompts");
  private readonly toastBox = h("toast");
  private readonly cursor = h("cursor");
  private readonly hold = h("hold");
  private holding = "";
  private readonly dialogs: { element: HTMLDialogElement; input: DialogInput }[] = [];
  private family: PadFamily = "xbox";
  private swapped = false;
  private idle = 0;
  private toastTimer = 0;
  private lastPrompts = "";
  private lastNudge = -Infinity;
  private barEnabled = true;
  constructor() {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(HOST_STYLES);
    this.root.adoptedStyleSheets = [sheet];
    this.layer.popover = "manual";
    this.bar.append(this.prompts);
    this.layer.append(this.bar, this.toastBox, this.hold, this.cursor);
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
    for (const element of [this.layer, ...this.dialogs.map((dialog) => dialog.element)]) {
      element.style.setProperty("--u", `${scale}px`);
    }
    this.lastPrompts = "";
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

  glyph(name: GlyphName): SVGElement {
    return glyphArt(name, this.family, this.swapped);
  }

  /** Shows the prompts if they say something new. Otherwise they stay as they are, faded or not. */
  setPrompts(prompts: Prompt[]): void {
    const summary = JSON.stringify(prompts);
    if (summary === this.lastPrompts) {
      return;
    }
    this.lastPrompts = summary;
    this.prompts.replaceChildren(
      ...prompts.map(({ glyphs, label }) =>
        h("prompt", ...glyphs.map((glyph) => this.glyph(glyph)), label),
      ),
    );
    this.showBar(prompts.length > 0);
  }

  /** The pad was used. */
  nudge(): void {
    const now = performance.now();
    if (now - this.lastNudge > FORGOTTEN_MS) {
      this.showBar(this.prompts.childElementCount > 0);
    }
    this.lastNudge = now;
  }

  private showBar(on: boolean): void {
    clearTimeout(this.idle);
    this.bar.classList.toggle("on", on && this.barEnabled);
    if (on) {
      this.mount();
      this.idle = window.setTimeout(() => this.bar.classList.remove("on"), IDLE_MS);
    }
  }

  /** A button is being held for something. The line fills up until it happens. */
  showHold(button: GlyphName, label: string, ms: number): void {
    if (this.holding === label) {
      return;
    }
    this.holding = label;
    this.mount();
    const line = h("line");
    this.hold.replaceChildren(this.glyph(button), h("", label), line);
    this.hold.className = "hold on";
    line.animate([{ scale: "0 1" }, { scale: "1 1" }], { duration: ms, fill: "forwards" });
  }

  endHold(isDone: boolean): void {
    if (this.holding) {
      this.holding = "";
      this.hold.className = "hold";
      if (isDone) {
        this.hold.animate(
          [
            { scale: "1", opacity: 1 },
            { scale: "1.1", opacity: 1 },
            { scale: "1", opacity: 0 },
          ],
          { duration: 260, easing: "ease-out" },
        );
      }
    }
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
    // The `translate` property applies outside `scale`, so pressing does not move the cursor.
    this.cursor.style.translate = `${x}px ${y}px`;
  }

  hideCursor(): void {
    this.cursor.className = "cursor";
  }

  /**
   * Opens a modal dialog, so its fields can take focus even over a fullscreen or modal page. Returns
   * a function that closes this dialog and no other, since a second one may have opened on top.
   */
  openDialog(content: HTMLElement, input: DialogInput = {}): () => void {
    this.mount();
    const element = document.createElement("dialog");
    element.className = "layer";
    element.style.setProperty("--u", this.layer.style.getPropertyValue("--u"));
    element.append(content);
    element.addEventListener("cancel", (event) => event.preventDefault());
    this.root.append(element);
    const dialog = { element, input };
    this.dialogs.push(dialog);
    element.showModal();
    this.raise();
    return () => {
      this.dialogs.splice(this.dialogs.indexOf(dialog), 1);
      element.close();
      element.remove();
    };
  }

  hide(): void {
    this.lastPrompts = "";
    this.lastNudge = -Infinity;
    this.showBar(false);
    this.endHold(false);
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
          const input = this.dialogs.at(-1)?.input;
          if (event instanceof KeyboardEvent && type === "keydown" && input?.onKey?.(event.key)) {
            event.preventDefault();
          }
          if (type === "input") {
            input?.onInput?.();
          }
        },
        true,
      );
    }
  }
}
