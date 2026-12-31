import { editField, readField } from "../agent/text.ts";
import {
  type ControlsSpec,
  type LauncherOverlay,
  type MenuSpec,
  type Overlay,
  type OverlayKit,
} from "../overlays/kit.ts";
import { type Button, type Direction } from "../pad/buttons.ts";
import { ACTIONS } from "../shared/actions.ts";
import { toAddress } from "../shared/address.ts";
import { ask, type LibraryItem, type TabAction } from "../shared/messages.ts";
import { type Prompt } from "./controls.ts";
import { KeyboardLayer } from "./keyboard.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { type OverlayFrame } from "./ui.ts";

const ARROWS: Record<Direction, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
};

let loading: Promise<OverlayKit | null> | null = null;

/** Loads the overlay bundle once. Asked for early, so that opening a menu never waits. */
export function loadOverlays(): Promise<OverlayKit | null> {
  loading ??= (async () => {
    if (!globalThis.handheldOverlays) {
      await ask("load-overlays", {});
    }
    const kit = globalThis.handheldOverlays ?? null;
    if (!kit) {
      loading = null;
    }
    return kit;
  })();
  return loading;
}

/**
 * Drives a Base UI overlay with the pad. To the overlay the pad is a keyboard, so everything that
 * works by keyboard, such as looping past the last item, works by pad.
 */
abstract class OverlayLayer implements Layer {
  abstract readonly name: string;
  protected readonly host: HostApi;
  protected readonly frame: OverlayFrame;

  constructor(host: HostApi) {
    this.host = host;
    this.frame = host.ui.openFrame();
    // The empty space around it. The on-screen keyboard is in here too, and must not count.
    this.frame.element.addEventListener("pointerdown", ({ target }) => {
      if (target === this.frame.element) {
        this.clickedOutside();
      }
    });
  }

  protected abstract readonly overlay: Overlay;

  press(button: Button): boolean {
    if (button === "a") {
      this.host.cue("select");
      this.frame.key("Enter");
    } else if (button === "b" || button === "menu") {
      this.dismiss();
    }
    return true;
  }

  step(dir: Direction): void {
    this.host.cue("move");
    this.frame.key(ARROWS[dir]);
  }

  closed(): void {
    this.overlay.close();
    this.frame.close();
  }

  protected clickedOutside(): void {
    this.dismiss();
  }

  protected dismiss(): void {
    this.host.cue("back");
    this.host.close(this);
  }
}

/** A list to choose from: the quick menu, or the options of a page's <select>. */
export class MenuLayer extends OverlayLayer {
  readonly name = "menu";
  protected readonly overlay: Overlay;

  constructor(host: HostApi, kit: OverlayKit, spec: Omit<MenuSpec, "onClose">) {
    super(host);
    this.overlay = kit.menu(this.frame.element, {
      ...spec,
      onChoose: (id) => {
        host.close(this);
        spec.onChoose(id);
      },
      onClose: () => host.close(this),
    });
  }
}

/** Every button, with what it does where the user was. */
export class ControlsLayer extends OverlayLayer {
  readonly name = "controls";
  protected readonly overlay: Overlay;

  constructor(host: HostApi, kit: OverlayKit, spec: Omit<ControlsSpec, "onClose" | "glyph">) {
    super(host);
    this.overlay = kit.controls(this.frame.element, {
      ...spec,
      glyph: (name) => host.ui.glyph(name),
      onChoose: (meaning) => {
        host.close(this);
        spec.onChoose(meaning);
      },
      onClose: () => host.close(this),
    });
  }
}

/** Search, addresses, tabs, bookmarks: everywhere there is to go. */
export class LauncherLayer extends OverlayLayer {
  readonly name = "launcher";
  /** On our own new tab it is the page, so holding works there as on any page. */
  readonly holds: boolean;
  protected readonly overlay: LauncherOverlay;
  private readonly isPermanent: boolean;
  private highlighted: LibraryItem | null = null;

  constructor(host: HostApi, kit: OverlayKit, isPermanent: boolean) {
    super(host);
    this.isPermanent = isPermanent;
    this.holds = isPermanent;
    this.overlay = kit.launcher(this.frame.element, {
      isPermanent,
      load,
      onItem: (item) => this.go(item),
      onSubmit: (query) => this.leave(destination(query)),
      onType: () => this.type(),
      onHighlight: (item) => {
        this.highlighted = item;
        host.refresh();
      },
      onClose: () => host.close(this),
    });
  }

  prompts(): Prompt[] {
    if (!this.highlighted) {
      return [{ glyphs: ["a"], label: "Type" }];
    }
    const isTab = this.highlighted.kind === "tab";
    return [
      { glyphs: ["a"], label: isTab ? "Switch to tab" : "Open" },
      { glyphs: ["x"], label: isTab ? ACTIONS["close-tab"] : ACTIONS.background },
      { glyphs: ["y"], label: "Type" },
    ];
  }

  override press(button: Button): boolean {
    const item = this.highlighted;
    switch (button) {
      case "a":
        if (item) {
          return super.press(button);
        }
        this.type();
        return true;
      case "x":
        if (item) {
          this.secondary(item);
        }
        return true;
      case "y":
        this.type();
        return true;
      case "b":
      case "menu":
        if (!this.isPermanent) {
          this.dismiss();
        }
        return true;
      default:
        // The rest act on the page, which is out of sight.
        return true;
    }
  }

  /** Opens the on-screen keyboard on our own field. */
  type(): void {
    const field = this.overlay.field();
    if (!field) {
      return;
    }
    field.focus();
    if (!this.host.settings.keyboard || !this.host.isTop(this)) {
      return;
    }
    this.overlay.setTyping(true);
    this.host.open(
      new KeyboardLayer(this.host, readField(field), {
        apply: (op) => {
          if (op.type !== "submit") {
            editField(field, op);
          }
          return Promise.resolve(readField(field));
        },
        submitted: () => {
          if (field.value.trim()) {
            this.leave(destination(field.value));
          }
        },
        leaveUp: () => this.step("down"),
        closed: () => this.overlay.setTyping(false),
      }),
    );
  }

  protected override clickedOutside(): void {
    if (!this.isPermanent) {
      this.dismiss();
    }
  }

  private go(item: LibraryItem): void {
    this.leave(
      item.tabId === undefined
        ? { type: "open", url: item.url }
        : { type: "activate", tabId: item.tabId },
    );
  }

  private secondary(item: LibraryItem): void {
    this.host.cue("select");
    const action: TabAction =
      item.tabId === undefined
        ? { type: "open", url: item.url, background: true }
        : { type: "close", tabId: item.tabId };
    void this.host.tab(action).then(() => this.overlay.refresh());
  }

  private leave(action: TabAction): void {
    if (!this.isPermanent) {
      this.host.close(this);
    }
    void this.host.tab(action);
  }
}

function destination(query: string): TabAction {
  const url = toAddress(query);
  return url ? { type: "open", url } : { type: "search", query: query.trim() };
}

async function load(query: string) {
  if (query) {
    return [{ title: "", items: (await ask("find", { query })) ?? [] }].filter(
      ({ items }) => items.length > 0,
    );
  }
  const library = await ask("library", {});
  return library
    ? [
        { title: "Tabs", items: library.tabs },
        { title: "Bookmarks", items: library.bookmarks },
        { title: "Most visited", items: library.top.slice(0, 8) },
      ].filter(({ items }) => items.length > 0)
    : [];
}
