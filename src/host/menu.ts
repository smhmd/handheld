import { createElement, type IconNode } from "lucide";

import { type Button, type Direction } from "../pad/buttons.ts";
import { type GlyphName } from "../pad/glyphs.ts";
import { FocusList } from "./focus-list.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { h, type Prompt } from "./ui.ts";

export interface MenuItem {
  icon?: IconNode;
  label: string;
  /** Shown on the right, such as the current value. */
  detail?: string;
  run: () => void;
  /** Left and right change a value instead of doing nothing. */
  adjust?: (by: -1 | 1) => Promise<string>;
  /** Choosing it leaves the menu open. */
  stays?: boolean;
}

export interface MenuSection {
  title: string;
  items: MenuItem[];
}

/** A list to choose from: the quick menu, or the options of a page's <select>. */
export class MenuLayer implements Layer {
  readonly name = "menu";
  private readonly host: HostApi;
  private readonly closeDialog: () => void;
  private readonly list = new FocusList();
  private readonly byElement = new Map<HTMLElement, MenuItem>();

  constructor(host: HostApi, sections: MenuSection[], selected = 0) {
    this.host = host;
    const panel = h("panel menu");
    const elements: HTMLElement[] = [];
    for (const { title, items } of sections) {
      const heading = document.createElement("h2");
      heading.textContent = title;
      panel.append(heading);
      for (const item of items) {
        const element = h(
          "item",
          ...(item.icon ? [createElement(item.icon)] : []),
          h("clip", item.label),
          h("dim", item.detail ?? ""),
        );
        element.addEventListener("click", () => this.run(element));
        this.byElement.set(element, item);
        elements.push(element);
        panel.append(element);
      }
    }
    this.closeDialog = host.ui.openDialog(panel, { onKey: (key) => this.key(key) });
    this.list.set(elements, elements[selected]);
  }

  prompts(): Prompt[] {
    return [
      { glyphs: ["a"], label: "Select" },
      { glyphs: ["b"], label: "Close" },
    ];
  }

  press(button: Button): boolean {
    if (button === "a" && this.list.current) {
      this.run(this.list.current);
    } else if (button === "b" || button === "menu") {
      this.host.cue("back");
      this.host.close(this);
    }
    return true;
  }

  step(dir: Direction): void {
    const { current } = this.list;
    const item = current && this.byElement.get(current);
    if (item?.adjust && (dir === "left" || dir === "right")) {
      this.host.cue("move");
      void item.adjust(dir === "left" ? -1 : 1).then((detail) => {
        current?.lastElementChild?.replaceChildren(detail);
      });
      return;
    }
    this.host.cue(this.list.move(dir) ? "move" : "edge");
  }

  closed(): void {
    this.closeDialog();
  }

  private run(element: HTMLElement): void {
    const item = this.byElement.get(element);
    this.host.cue("select");
    if (!item?.stays) {
      this.host.close(this);
    }
    item?.run();
  }

  private key(key: string): boolean {
    const steps: Partial<Record<string, Direction>> = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
    };
    const dir = steps[key];
    if (dir) {
      this.step(dir);
    } else if (key === "Enter") {
      this.press("a");
    } else if (key === "Escape") {
      this.press("b");
    } else {
      return false;
    }
    return true;
  }
}

/** What every button does, for looking up rather than remembering. */
export class HelpLayer implements Layer {
  readonly name = "help";
  private readonly host: HostApi;
  private readonly closeDialog: () => void;

  constructor(host: HostApi, rows: { glyphs: GlyphName[]; label: string }[]) {
    this.host = host;
    const heading = document.createElement("h2");
    heading.textContent = "Controls";
    this.closeDialog = host.ui.openDialog(
      h(
        "panel menu",
        heading,
        h(
          "help",
          ...rows.flatMap(({ glyphs, label }) => [
            h("prompt", ...glyphs.map((glyph) => host.ui.glyph(glyph))),
            h("", label),
          ]),
        ),
      ),
      {
        onKey: () => {
          host.close(this);
          return true;
        },
      },
    );
  }

  prompts(): Prompt[] {
    return [{ glyphs: ["b"], label: "Close" }];
  }

  press(): boolean {
    this.host.close(this);
    return true;
  }

  closed(): void {
    this.closeDialog();
  }
}
