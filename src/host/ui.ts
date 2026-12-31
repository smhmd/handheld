import { attachStyle, HOST_TAG } from "../agent/dom.ts";
import { type glyphArt } from "../pad/glyph-art.ts";
import { type GlyphName, type PadFamily } from "../pad/glyphs.ts";
import { iconArt, type IconName } from "../pad/icons.ts";
import { type Control, type Prompt } from "./controls.ts";
import { HOST_STYLES } from "./styles.ts";

type Child = Node | string;

export function h(className: string, ...children: Child[]): HTMLDivElement {
  const element = document.createElement("div");
  element.className = className;
  element.append(...children);
  return element;
}

export type GlyphArt = typeof glyphArt;

/** What is going on, as opposed to what the buttons do: a video's time. */
export interface Status {
  icon: IconName;
  text: string;
}

/** A modal layer over the page for one overlay to draw in. */
export interface OverlayFrame {
  element: HTMLElement;
  /** Presses a key on whatever has focus in here. */
  key: (key: string) => void;
  close: () => void;
}

/** The bar stays while the pad is in use, and this long after. */
const IDLE_MS = 8000;
/** Over a film it leaves sooner. */
const FILM_IDLE_MS = 3000;
const MESSAGE_MS = 6000;

function ring(): SVGElement {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", "0 0 40 40");
  svg.setAttribute("class", "ring");
  for (const name of ["track", "fill"]) {
    const circle = document.createElementNS(namespace, "circle");
    circle.setAttribute("class", name);
    circle.setAttribute("cx", "20");
    circle.setAttribute("cy", "20");
    circle.setAttribute("r", "17.5");
    circle.setAttribute("pathLength", "1");
    svg.append(circle);
  }
  return svg;
}

/** What the corner bar is currently showing. */
type BarState =
  | { mode: "prompts" }
  | { mode: "message" }
  | { mode: "holding"; button: GlyphName; circle: SVGElement };

/** Everything Handheld draws in the top frame except the focus ring. */
export class Ui {
  readonly layer = h("layer");
  private readonly host = document.createElement(HOST_TAG);
  private readonly root = this.host.attachShadow({ mode: "closed" });
  private readonly bar = h("bar");
  private readonly status = h("status");
  private readonly prompts = h("prompts");
  private readonly cursor = h("cursor");
  private barState: BarState = { mode: "prompts" };
  private readonly dialogs: HTMLDialogElement[] = [];
  private family: PadFamily = "xbox";
  private swapped = false;
  private idle = 0;
  private shown: Prompt[] = [];
  private shownStatus = "";
  private isFilm = false;
  private barEnabled = true;
  private readonly loadArt: () => Promise<GlyphArt | null>;
  private art: GlyphArt | null = null;
  private loading: Promise<void> | null = null;

  constructor(loadArt: () => Promise<GlyphArt | null>) {
    this.loadArt = loadArt;
    attachStyle(this.root, HOST_STYLES);
    this.layer.popover = "manual";
    this.status.hidden = true;
    this.bar.append(this.status, this.prompts);
    this.layer.append(this.bar, this.cursor);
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
    for (const element of [this.layer, ...this.dialogs]) {
      element.style.setProperty("--u", `${scale}px`);
    }
    if (this.barState.mode === "prompts") {
      this.draw();
    }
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

  /** A button's picture. The art loads on first use, and appears here when it has. */
  glyph(name: GlyphName): HTMLElement {
    const slot = h("slot");
    const { family, swapped } = this;
    if (this.art) {
      slot.append(this.art(name, family, swapped));
      return slot;
    }
    this.loading ??= this.loadArt().then((art) => {
      this.art = art;
      this.loading = null;
    });
    void this.loading.then(() => {
      if (this.art) {
        slot.replaceChildren(this.art(name, family, swapped));
      }
    });
    return slot;
  }

  /** With a + between buttons that are pressed together. */
  buttons({ glyphs, isTogether }: Control): Child[] {
    return glyphs.flatMap((name, at) => [...(isTogether && at > 0 ? ["+"] : []), this.glyph(name)]);
  }

  setPrompts(prompts: Prompt[], isFilm = false): void {
    this.isFilm = isFilm;
    if (JSON.stringify(prompts) === JSON.stringify(this.shown)) {
      return;
    }
    this.shown = prompts;
    if (this.barState.mode === "prompts") {
      this.draw();
      this.show();
    }
  }

  /** Changes in place, and never brings the bar back by itself: it changes every second. */
  setStatus(status: Status | null): void {
    const next = status ? `${status.icon} ${status.text}` : "";
    if (next === this.shownStatus) {
      return;
    }
    this.shownStatus = next;
    this.status.hidden = status === null;
    this.status.replaceChildren(...(status ? [iconArt(status.icon), status.text] : []));
  }

  private draw(prompts = this.shown): void {
    this.prompts.replaceChildren(
      ...prompts.map(({ glyphs, label }) =>
        h("prompt", ...glyphs.map((glyph) => h("button", this.glyph(glyph))), label),
      ),
    );
  }

  /** The pad was used. */
  nudge(): void {
    if (this.barState.mode === "prompts") {
      this.show();
    }
  }

  private show(ms = this.isFilm ? FILM_IDLE_MS : IDLE_MS): void {
    const isOn =
      this.prompts.childElementCount > 0 && (this.barEnabled || this.barState.mode === "message");
    this.bar.classList.toggle("on", isOn);
    clearTimeout(this.idle);
    if (isOn) {
      this.mount();
      this.idle = window.setTimeout(() => {
        this.bar.classList.remove("on");
        this.barState = { mode: "prompts" };
        this.draw();
      }, ms);
    }
  }

  /** The few things worth saying take the place of the prompts for a moment. */
  say(...content: Child[]): void {
    this.setStatus(null);
    this.prompts.replaceChildren(h("prompt", ...content));
    this.barState = { mode: "message" };
    this.show(MESSAGE_MS);
  }

  /** The button's own prompt says what holding it does, and a ring fills around it until it does. */
  showHold(button: GlyphName, label: string, ms: number): void {
    if (this.barState.mode === "holding") {
      return;
    }
    const at = this.shown.findIndex(({ glyphs }) => glyphs.includes(button));
    const prompt = { glyphs: [button], label };
    this.draw(
      at === -1 ? [prompt, ...this.shown] : this.shown.map((own, i) => (i === at ? prompt : own)),
    );
    const circle = ring();
    this.prompts.children[Math.max(0, at)]?.querySelector(".button")?.append(circle);
    circle.lastElementChild?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: ms,
      fill: "forwards",
    });
    this.barState = { mode: "holding", button, circle };
    this.mount();
    clearTimeout(this.idle);
    this.bar.classList.add("on");
  }

  endHold(isDone: boolean): void {
    if (this.barState.mode !== "holding") {
      return;
    }
    const { circle } = this.barState;
    this.barState = { mode: "prompts" };
    const finish = (): void => {
      if (this.barState.mode === "prompts") {
        this.draw();
      }
    };
    circle
      .animate(isDone ? [{}, { scale: "1.35", opacity: 0 }] : [{}, { opacity: 0 }], {
        duration: isDone ? 220 : 90,
        fill: "forwards",
      })
      .finished.then(finish, finish);
    this.show();
  }

  moveCursor(x: number, y: number, state: { over: boolean; down: boolean }): void {
    this.mount();
    this.cursor.className = `cursor on${state.over ? " over" : ""}${state.down ? " down" : ""}`;
    // The `translate` property applies outside `scale`, so pressing does not move the cursor.
    this.cursor.style.translate = `${x}px ${y}px`;
  }

  /** Over what is drawn here. The page has its own way. */
  hideMouse(isHidden: boolean): void {
    this.host.classList.toggle("by-pad", isHidden);
  }

  hideCursor(): void {
    this.cursor.className = "cursor";
  }

  /**
   * A real modal dialog, so what is in it can take focus even over a fullscreen or modal page.
   * Closing one leaves any other open, since a second may have opened on top.
   */
  openFrame(): OverlayFrame {
    this.mount();
    const element = document.createElement("dialog");
    element.className = `layer ${this.family}`;
    element.style.setProperty("--u", this.layer.style.getPropertyValue("--u"));
    // Escape is the overlay's to handle.
    element.addEventListener("cancel", (event) => event.preventDefault());
    this.root.append(element);
    this.dialogs.push(element);
    element.showModal();
    this.raise();
    return {
      element,
      key: (key) => {
        const { activeElement } = this.root;
        (activeElement ?? element).dispatchEvent(
          new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true }),
        );
      },
      close: () => {
        this.dialogs.splice(this.dialogs.indexOf(element), 1);
        element.close();
        element.remove();
      },
    };
  }

  /** Where the on-screen keyboard goes: with the overlay it types into, since the rest is inert. */
  keyboardParent(): HTMLElement {
    return this.dialogs.at(-1) ?? this.layer;
  }

  hide(): void {
    this.shown = [];
    this.setStatus(null);
    this.endHold(false);
    this.hideCursor();
    if (this.barState.mode === "prompts") {
      this.draw();
      this.show();
    }
  }

  destroy(): void {
    clearTimeout(this.idle);
    for (const dialog of this.dialogs.splice(0)) {
      dialog.close();
      dialog.remove();
    }
    this.host.remove();
  }

  owns(event: Event): boolean {
    return event.target === this.host;
  }

  /**
   * Typing in our own fields must not trigger the page's shortcuts, so the page never gets these
   * events. Our overlays get a copy that stays inside our shadow root. The browser still acts on the
   * original, which is what puts the character in the field.
   */
  private isolateKeys(): void {
    for (const type of ["keydown", "keypress", "keyup", "beforeinput", "input"]) {
      addEventListener(
        type,
        (event) => {
          if (!this.owns(event)) {
            return;
          }
          event.stopImmediatePropagation();
          const inside = this.root.activeElement;
          if (event instanceof KeyboardEvent && type === "keydown") {
            const { key, code, shiftKey, ctrlKey, altKey, metaKey, repeat } = event;
            const init = { key, code, shiftKey, ctrlKey, altKey, metaKey, repeat };
            const copy = new KeyboardEvent(type, { ...init, bubbles: true, cancelable: true });
            if (inside?.dispatchEvent(copy) === false) {
              event.preventDefault();
            }
          } else if (type === "input") {
            inside?.dispatchEvent(new Event("input", { bubbles: true }));
          }
        },
        true,
      );
    }
  }
}
