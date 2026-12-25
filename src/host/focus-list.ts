import { type Direction } from "../pad/buttons.ts";
import { rankCandidates, toRect } from "../shared/geometry.ts";

/** Spatial focus among our own elements, using the same rules as on pages. */
export class FocusList {
  current: HTMLElement | null = null;
  private items: HTMLElement[] = [];

  set(items: HTMLElement[], initial?: HTMLElement): void {
    this.items = items;
    this.focus(initial ?? items.find((item) => item === this.current) ?? items[0] ?? null);
  }

  focus(item: HTMLElement | null): void {
    this.current?.classList.remove("focus");
    this.current = item;
    item?.classList.add("focus");
    item?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  move(dir: Direction): boolean {
    const { current } = this;
    if (!current) {
      return false;
    }
    const next = rankCandidates(
      toRect(current.getBoundingClientRect()),
      dir,
      this.items
        .filter((item) => item !== current)
        .map((item) => ({ item, rect: toRect(item.getBoundingClientRect()) })),
    )[0];
    if (!next) {
      return false;
    }
    this.focus(next.item);
    return true;
  }
}
