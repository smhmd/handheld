import { type Button, type Direction } from "../pad/buttons.ts";
import { type PadFrame } from "../pad/reader.ts";
import { ask, type TextOp, type TextState, type VoiceEvent } from "../shared/messages.ts";
import { FocusList } from "./focus-list.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { h, type Prompt } from "./ui.ts";

const LETTERS = ["1234567890", "qwertyuiop", "asdfghjkl'", "zxcvbnm,.?"];
const SYMBOLS = ["1234567890", "@#$%&*-+()", "!\"':;/\\_=~", "[]{}<>|^€£"];
const NUMBERS = ["123", "456", "789", "-0.", "/:+"];
const SHIFT_AT = 0.5;

const VOICE_FAILURES: Record<Extract<VoiceEvent, { type: "failed" }>["reason"], string> = {
  permission: "Voice needs the microphone. Allow it once in Pad Mode settings.",
  network: "Voice could not reach the speech service.",
  silence: "Didn't catch that.",
  unavailable: "This browser has no speech recognition.",
};

/** Where typed text goes: a page's field through its agent, or the launcher's own field. */
export interface TextSink {
  apply(op: TextOp): Promise<TextState | null>;
  /** After Enter. */
  submitted(): void;
  /** Moving up past the top row. */
  leaveUp?(): void;
  closed?(): void;
}

export class KeyboardLayer implements Layer {
  readonly name = "keyboard";
  private readonly host: HostApi;
  private readonly sink: TextSink;
  private text: TextState;
  private readonly keys = new FocusList();
  private readonly preview = h("preview");
  private readonly board = h("keyboard");
  private shifted = false;
  private capsLock = false;
  private symbols = false;
  private listening = false;
  private interim = "";

  constructor(host: HostApi, text: TextState, sink: TextSink) {
    this.host = host;
    this.text = text;
    this.sink = sink;
    // Tapping a key works too. Keep the press from taking focus away from the field.
    this.board.addEventListener("pointerdown", (event) => event.preventDefault());
    this.board.addEventListener("mousedown", (event) => event.preventDefault());
    this.host.ui.mount();
    this.host.ui.layer.append(this.board);
    this.render();
    void this.host.command({ type: "make-room", bottom: this.board.offsetHeight + 24 });
  }

  prompts(): Prompt[] {
    return [];
  }

  press(button: Button): boolean {
    switch (button) {
      case "a":
        this.keys.current?.click();
        break;
      case "b":
        this.host.close(this);
        break;
      case "x":
        this.edit({ type: "backspace" });
        break;
      case "y":
        this.edit({ type: "insert", text: " " });
        break;
      case "lb":
      case "rb":
        this.edit({ type: "caret", by: button === "lb" ? -1 : 1 });
        break;
      case "l3":
        this.capsLock = !this.capsLock;
        this.render();
        break;
      case "view":
        this.toggleVoice();
        break;
      case "menu":
        this.submit();
        break;
      default:
        break;
    }
    return true;
  }

  step(dir: Direction): void {
    if (this.keys.move(dir)) {
      this.host.cue("move");
    } else if (dir === "up" && this.sink.leaveUp) {
      this.host.close(this);
      this.sink.leaveUp();
    } else if (dir === "left" || dir === "right") {
      this.wrap(dir);
    }
  }

  tick(frame: PadFrame): void {
    const shifted = frame.lt > SHIFT_AT;
    const symbols = frame.rt > SHIFT_AT;
    if (shifted !== this.shifted || symbols !== this.symbols) {
      this.shifted = shifted;
      this.symbols = symbols;
      this.render();
    }
  }

  voice(event: VoiceEvent): void {
    this.listening = event.type === "listening" || (event.type === "text" && this.listening);
    if (event.type === "text") {
      this.interim = event.final ? "" : event.text;
      if (event.final) {
        const { value } = this.text;
        this.edit({
          type: "insert",
          text: value && !/\s$/.test(value) ? ` ${event.text}` : event.text,
        });
      }
    } else if (event.type === "failed") {
      this.host.ui.toast(VOICE_FAILURES[event.reason]);
    }
    if (!this.listening) {
      this.interim = "";
    }
    this.render();
  }

  closed(): void {
    if (this.listening) {
      void ask("voice-stop", {});
    }
    this.board.remove();
    void this.host.command({ type: "make-room", bottom: 0 });
    this.sink.closed?.();
  }

  private toggleVoice(): void {
    this.host.cue("open");
    if (this.listening) {
      void ask("voice-stop", {});
    } else {
      void ask("voice-start", { lang: navigator.language });
    }
  }

  private edit(op: TextOp): void {
    this.host.cue("move");
    void this.sink.apply(op).then((text) => {
      if (text) {
        this.text = text;
        this.renderPreview();
      }
    });
  }

  private submit(): void {
    this.host.cue("select");
    void this.sink.apply({ type: "submit" }).then(() => {
      this.host.close(this);
      this.sink.submitted();
    });
  }

  private wrap(dir: "left" | "right"): void {
    const row = this.keys.current?.parentElement;
    const target = dir === "left" ? row?.lastElementChild : row?.firstElementChild;
    if (target instanceof HTMLElement) {
      this.keys.focus(target);
      this.host.cue("move");
    }
  }

  private renderPreview(): void {
    const { value, caret, secret, label } = this.text;
    const shown = secret ? "•".repeat(value.length) : value;
    // Only the part around the caret, so long text never pushes it out of view.
    const before = shown.slice(Math.max(0, caret - 48), caret);
    const line = h("clip", before, h("caret"), shown.slice(caret, caret + 24));
    if (this.interim) {
      line.append(h("dim", ` ${this.interim}`));
    }
    const status = this.listening ? "Listening…" : label;
    this.preview.replaceChildren(line, h("dim clip", status));
  }

  private render(): void {
    const upper = this.shifted !== this.capsLock;
    const position = this.keys.current?.dataset["key"];
    const items: HTMLElement[] = [];
    const key = (
      id: string,
      action: () => void,
      className: string,
      ...content: (Node | string)[]
    ) => {
      const element = h(`item key ${className}`, ...content);
      element.dataset["key"] = id;
      element.addEventListener("click", action);
      items.push(element);
      return element;
    };
    const rows = this.symbols ? SYMBOLS : this.text.layout === "number" ? NUMBERS : LETTERS;
    const grid = rows.map((row, y) =>
      h(
        "keys",
        ...Array.from(row, (character, x) => {
          const text = upper ? character.toUpperCase() : character;
          return key(`${y}-${x}`, () => this.edit({ type: "insert", text }), "", text);
        }),
      ),
    );
    const { ui } = this.host;
    const lit = (on: boolean): string => (on ? "wide lit" : "wide");
    grid.push(
      h(
        "keys",
        key("shift", () => this.press("l3"), lit(upper), ui.glyph("lt"), "Shift"),
        key(
          "symbols",
          () => {
            this.symbols = !this.symbols;
            this.render();
          },
          lit(this.symbols),
          ui.glyph("rt"),
          "?#+",
        ),
        key("space", () => this.press("y"), "space", ui.glyph("y"), "Space"),
        key("delete", () => this.press("x"), "wide", ui.glyph("x"), "⌫"),
        key("voice", () => this.toggleVoice(), lit(this.listening), ui.glyph("view"), "Voice"),
        key("enter", () => this.submit(), "wide", ui.glyph("menu"), "Enter"),
      ),
    );
    this.renderPreview();
    this.board.replaceChildren(this.preview, ...grid);
    this.keys.set(
      items,
      items.find((item) => item.dataset["key"] === (position ?? "2-4")) ?? items[0],
    );
  }
}
