import { type Button, type Direction } from "../pad/buttons.ts";
import { iconArt } from "../pad/icons.ts";
import { type PadFrame } from "../pad/reader.ts";
import { type TextOp, type TextState } from "../shared/messages.ts";
import { FocusList } from "./focus-list.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { h } from "./ui.ts";

const LETTERS = ["1234567890", "qwertyuiop", "asdfghjkl'", "zxcvbnm,.?"];
const SYMBOLS = ["1234567890", "@#$%&*-+()", "!\"':;/\\_=~", "[]{}<>|^€£"];
const NUMBERS = ["123", "456", "789", "-0.", "/:+"];
const SHIFT_AT = 0.5;
/** The stick has to come back further than it went, or a trembling one would type twice. */
const CARET_ENGAGE = 0.55;
const CARET_RELEASE = 0.35;
const CARET_DELAY_S = 0.36;
const CARET_REPEAT_S = 0.09;
/** The key each button stands for. The rest press the highlighted one, or none. */
const BUTTON_KEYS: Partial<Record<Button, string>> = {
  x: "delete",
  y: "space",
  menu: "enter",
  l3: "shift",
  b: "",
  r3: "",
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
  private readonly board = h("keyboard");
  private shifted = false;
  private capsLock = false;
  private symbols = false;
  private caretBy: -1 | 0 | 1 = 0;
  private caretWait = 0;

  constructor(host: HostApi, text: TextState, sink: TextSink) {
    this.host = host;
    this.text = text;
    this.sink = sink;
    // Tapping a key works too. Keep the press from taking focus away from the field.
    this.board.addEventListener("pointerdown", (event) => event.preventDefault());
    this.board.addEventListener("mousedown", (event) => event.preventDefault());
    this.host.ui.mount();
    this.host.ui.keyboardParent().append(this.board);
    this.render();
    void this.host.command({ type: "make-room", bottom: this.board.offsetHeight + 24 });
  }

  press(button: Button): boolean {
    if (button !== "a") {
      this.flash(BUTTON_KEYS[button]);
    }
    switch (button) {
      case "a":
        // Its own click shows it.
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
      case "l3":
        this.capsLock = !this.capsLock;
        this.render();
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

  tick(frame: PadFrame, seconds: number): void {
    this.moveCaret(frame.right.x, seconds);
    const shifted = frame.lt > SHIFT_AT;
    const symbols = frame.rt > SHIFT_AT;
    if (shifted !== this.shifted || symbols !== this.symbols) {
      this.shifted = shifted;
      this.symbols = symbols;
      this.render();
    }
  }

  /** One character at a time, and on while the stick is held. */
  private moveCaret(tilt: number, seconds: number): void {
    const isOver = Math.abs(tilt) > (this.caretBy === 0 ? CARET_ENGAGE : CARET_RELEASE);
    const by = isOver ? (tilt < 0 ? -1 : 1) : 0;
    this.caretWait -= seconds;
    if (by === 0 || (by === this.caretBy && this.caretWait > 0)) {
      this.caretBy = by;
      return;
    }
    this.caretWait = by === this.caretBy ? CARET_REPEAT_S : CARET_DELAY_S;
    this.caretBy = by;
    this.flash(by < 0 ? "caret-left" : "caret-right");
    this.edit({ type: "caret", by });
  }

  closed(): void {
    this.board.remove();
    void this.host.command({ type: "make-room", bottom: 0 });
    this.sink.closed?.();
  }

  /** Shows the key going down, whichever way it was pressed. */
  private flash(id: string | undefined): void {
    const key =
      id === undefined ? this.keys.current : this.board.querySelector(`[data-key="${id}"]`);
    key?.animate(
      [
        { scale: "0.93", background: "var(--accent)", color: "#fff", offset: 0 },
        { scale: "0.93", background: "var(--accent)", color: "#fff", offset: 0.4 },
        { scale: "1" },
      ],
      { duration: 210, easing: "ease-out" },
    );
  }

  private edit(op: TextOp): void {
    this.host.cue("move");
    void this.sink.apply(op).then((text) => {
      if (text) {
        this.text = text;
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
      const element = h(`key ${className}`, ...content);
      element.dataset["key"] = id;
      element.addEventListener("click", () => {
        action();
        this.flash(id);
      });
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
        key("shift", () => this.press("l3"), lit(upper), ui.glyph("lt"), iconArt("shift")),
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
        key(
          "caret-left",
          () => this.edit({ type: "caret", by: -1 }),
          "",
          ui.glyph("rs"),
          iconArt("left"),
        ),
        key("caret-right", () => this.edit({ type: "caret", by: 1 }), "", iconArt("right")),
        key("space", () => this.press("y"), "space", ui.glyph("y"), iconArt("space")),
        key("delete", () => this.press("x"), "wide", ui.glyph("x"), iconArt("delete")),
        key("enter", () => this.submit(), "wide", ui.glyph("menu"), iconArt("enter")),
      ),
    );
    // The text itself shows in the field, which is kept in view above the keyboard.
    this.board.replaceChildren(...grid);
    this.keys.set(
      items,
      items.find((item) => item.dataset["key"] === (position ?? "2-4")) ?? items[0],
    );
  }
}
