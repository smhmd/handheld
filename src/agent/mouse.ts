import { allRoots, ancestors, attachStyle, hit, type OwnedSheet } from "./dom.ts";

/**
 * The mouse pointer is put away while the pad is in use, with the page's own means: `cursor: none`
 * on whatever the mouse rests on. Moving the mouse brings it back.
 */

const HIDDEN = ":hover { cursor: none !important; }";

/**
 * What showed the hand when last read. Pages have buttons that nothing else gives away, and under a
 * mouse whose pointer is hidden they cannot be told by it. But they were read before, on their way
 * onto the screen.
 */
const known = new WeakSet<Element>();
let isHidden = false;

/** Whether an element has, or without us would have, the pointing hand for a cursor. */
export function hasHand(element: Element, { cursor } = getComputedStyle(element)): boolean {
  if (cursor === "pointer") {
    known.add(element);
    return true;
  }
  return isHidden && cursor === "none" && known.has(element);
}

export class MousePointer {
  private readonly sheets = new Map<Document | ShadowRoot, OwnedSheet>();

  hide(): void {
    if (isHidden) {
      return;
    }
    // What the mouse rests on now has to be read before it is changed.
    const [under] = [...document.querySelectorAll(":hover")].slice(-1);
    for (const element of under ? [under, ...ancestors(under)] : []) {
      hasHand(element);
    }
    isHidden = true;
    for (const root of allRoots()) {
      const sheet = this.sheets.get(root);
      if (sheet) {
        sheet.setDisabled(false);
      } else {
        this.sheets.set(root, attachStyle(root, HIDDEN));
      }
    }
  }

  show(): void {
    if (!isHidden) {
      return;
    }
    isHidden = false;
    for (const [root, sheet] of this.sheets) {
      sheet.setDisabled(true);
      if (root instanceof ShadowRoot && !root.host.isConnected) {
        this.sheets.delete(root);
      }
    }
  }
}

/** Whether what is at a point would show the hand. */
export function hasHandAt(x: number, y: number): boolean {
  const element = hit(x, y);
  if (!element) {
    return false;
  }
  // Under a hidden pointer, what an element takes over from the ones around it is lost too.
  return (
    hasHand(element) || (isHidden && [...ancestors(element)].some((parent) => known.has(parent)))
  );
}
