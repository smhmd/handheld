import { createElement, Globe, Search } from "lucide";

import { editField, readField, startEditing } from "../agent/text.ts";
import { type Button, type Direction } from "../pad/buttons.ts";
import { shortAddress, toAddress } from "../shared/address.ts";
import { ask, type LibraryItem, type TabAction, type VoiceEvent } from "../shared/messages.ts";
import { FocusList } from "./focus-list.ts";
import { KeyboardLayer } from "./keyboard.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { h, type Prompt } from "./ui.ts";

interface Entry {
  item: LibraryItem | null;
  run: (background: boolean) => void;
}

export interface LauncherOptions {
  /** The start page is nothing but a launcher, so it cannot be closed. */
  permanent?: boolean;
}

/** Search, addresses, tabs, bookmarks: everywhere there is to go. */
export class LauncherLayer implements Layer {
  readonly name = "launcher";
  private readonly host: HostApi;
  private readonly closeDialog: () => void;
  private readonly permanent: boolean;
  private readonly field = document.createElement("input");
  private readonly results = h("");
  private readonly panel = h("panel launcher", this.field, this.results);
  private readonly list = new FocusList();
  private readonly entries = new Map<HTMLElement, Entry>();
  private request = 0;

  constructor(host: HostApi, { permanent = false }: LauncherOptions = {}) {
    this.host = host;
    this.permanent = permanent;
    this.field.placeholder = "Search or enter an address";
    this.field.spellcheck = false;
    this.field.autocomplete = "off";
    this.field.addEventListener("click", () => this.type());
    this.closeDialog = host.ui.openDialog(this.panel, {
      onKey: (key) => this.key(key),
      onInput: () => void this.update(),
    });
    startEditing(this.field);
    this.list.set([this.field]);
    void this.update();
  }

  prompts(): Prompt[] {
    const { current } = this.list;
    if (current === this.field) {
      return [
        { glyphs: ["a"], label: "Type" },
        { glyphs: ["dpad"], label: "Tabs and bookmarks" },
        ...this.closePrompt(),
      ];
    }
    const isTab = (current && this.entries.get(current)?.item?.kind) === "tab";
    return [
      { glyphs: ["a"], label: isTab ? "Switch" : "Open" },
      { glyphs: ["x"], label: isTab ? "Close tab" : "Open in background" },
      ...this.closePrompt(),
    ];
  }

  press(button: Button): boolean {
    const { current } = this.list;
    switch (button) {
      case "a":
        if (current === this.field) {
          this.type();
        } else {
          this.run(false);
        }
        return true;
      case "x":
        this.run(true);
        return true;
      case "y":
        this.type();
        return true;
      case "menu":
        this.go();
        return true;
      case "b":
        if (!this.permanent) {
          this.host.cue("back");
          this.host.close(this);
        }
        return true;
      default:
        // Bumpers still switch tabs. The rest act on the page, which is out of sight.
        return button !== "lb" && button !== "rb";
    }
  }

  step(dir: Direction): void {
    this.host.cue(this.list.move(dir) ? "move" : "edge");
    this.host.refresh();
  }

  closed(): void {
    this.closeDialog();
  }

  /** Opens the on-screen keyboard on our field. */
  type(): void {
    if (!this.host.settings.keyboard) {
      startEditing(this.field);
      return;
    }
    this.list.focus(this.field);
    this.panel.classList.add("typing");
    const state = () => ({ ...readField(this.field), label: "Search or address" });
    const keyboard = new KeyboardLayer(this.host, state(), {
      apply: (op) => {
        if (op.type !== "submit") {
          editField(this.field, op);
          void this.update();
        }
        return Promise.resolve(state());
      },
      submitted: () => this.go(),
      leaveUp: () => this.step("down"),
      closed: () => this.panel.classList.remove("typing"),
    });
    this.host.open(keyboard);
  }

  voice(_event: VoiceEvent): void {
    // Speech arrives through the keyboard, which is open whenever voice is.
  }

  private closePrompt(): Prompt[] {
    return this.permanent ? [] : [{ glyphs: ["b"], label: "Close" }];
  }

  private go(): void {
    const typed = this.field.value.trim();
    if (typed) {
      this.leave(this.destination(typed));
    }
  }

  private destination(typed: string, background = false): TabAction {
    const url = toAddress(typed);
    return url ? { type: "open", url, background } : { type: "search", query: typed, background };
  }

  private leave(action: TabAction): void {
    this.host.cue("select");
    if (!this.permanent) {
      this.host.close(this);
    }
    void this.host.tab(action);
  }

  private run(secondary: boolean): void {
    const { current } = this.list;
    if (current) {
      this.entries.get(current)?.run(secondary);
    }
  }

  private key(key: string): boolean {
    const vertical: Partial<Record<string, Direction>> = { ArrowUp: "up", ArrowDown: "down" };
    const horizontal: Partial<Record<string, Direction>> = {
      ArrowLeft: "left",
      ArrowRight: "right",
    };
    // In the field, left and right belong to the caret.
    const dir = vertical[key] ?? (this.list.current === this.field ? undefined : horizontal[key]);
    if (dir) {
      this.step(dir);
    } else if (key === "Enter") {
      if (this.list.current === this.field) {
        this.go();
      } else {
        this.run(false);
      }
    } else if (key === "Escape") {
      this.press("b");
    } else {
      return false;
    }
    return true;
  }

  private async update(): Promise<void> {
    this.request += 1;
    const { request } = this;
    const typed = this.field.value.trim();
    const content = typed ? await this.found(typed) : await this.home();
    if (request !== this.request) {
      return;
    }
    const wasInField = this.list.current === this.field;
    this.results.replaceChildren(...content);
    const shown = [...this.entries.keys()].filter((element) => this.results.contains(element));
    for (const element of this.entries.keys()) {
      if (!shown.includes(element)) {
        this.entries.delete(element);
      }
    }
    this.list.set([this.field, ...shown], wasInField ? this.field : undefined);
    this.host.refresh();
  }

  private async home(): Promise<HTMLElement[]> {
    const library = await ask("library", {});
    if (!library) {
      return [];
    }
    return [
      ...this.section("Open tabs", library.tabs),
      ...this.section("Most visited", library.top),
      ...this.section("Bookmarks", library.bookmarks),
    ];
  }

  private section(title: string, items: LibraryItem[]): HTMLElement[] {
    if (items.length === 0) {
      return [];
    }
    const heading = document.createElement("h2");
    heading.textContent = title;
    const cards = items.map((item) =>
      this.entry(
        item,
        icon(item),
        h("clip", item.title || shortAddress(item.url)),
        h("dim clip", shortAddress(item.url)),
      ),
    );
    return [heading, h("row", ...cards)];
  }

  private async found(typed: string): Promise<HTMLElement[]> {
    const url = toAddress(typed);
    const first = h(
      "item",
      createElement(url ? Globe : Search),
      h("clip", url ? shortAddress(url) : typed),
    );
    this.entries.set(first, {
      item: null,
      run: (background) => this.leave(this.destination(typed, background)),
    });
    first.addEventListener("click", () => this.entries.get(first)?.run(false));
    const items = (await ask("find", { query: typed })) ?? [];
    const kinds = { tab: "Open tab", bookmark: "Bookmark", history: "Visited", top: "Visited" };
    return [
      h(
        "list",
        first,
        ...items.map((item) =>
          this.entry(
            item,
            icon(item),
            h(
              "",
              h("clip", item.title || shortAddress(item.url)),
              h("dim clip", `${kinds[item.kind]} · ${shortAddress(item.url)}`),
            ),
          ),
        ),
      ),
    ];
  }

  private entry(item: LibraryItem, ...content: HTMLElement[]): HTMLElement {
    const element = h("item", ...content);
    const { tabId, url } = item;
    this.entries.set(element, {
      item,
      run: (secondary) => {
        if (tabId === undefined) {
          if (secondary) {
            this.host.cue("select");
            this.host.ui.toast("Opened in background");
            void this.host.tab({ type: "open", url, background: true });
          } else {
            this.leave({ type: "open", url });
          }
        } else if (secondary) {
          this.host.cue("back");
          void this.host.tab({ type: "close", tabId }).then(() => this.update());
        } else {
          this.leave({ type: "activate", tabId });
        }
      },
    });
    element.addEventListener("click", () => this.entries.get(element)?.run(false));
    return element;
  }
}

/** Chrome's own copy of the site's icon, so nothing is fetched from the network. */
function icon(item: LibraryItem): HTMLElement {
  const image = document.createElement("img");
  image.className = "icon";
  image.alt = "";
  image.src = chrome.runtime.getURL(
    `/_favicon/?${new URLSearchParams({ pageUrl: item.url, size: "32" }).toString()}`,
  );
  image.addEventListener("error", () => image.remove());
  return image;
}
