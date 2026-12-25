import { ancestors } from "./dom.ts";

interface Point {
  x: number;
  y: number;
}

/** The mouse's pointer id. It always counts as active, so pages may capture it. */
const MOUSE = 1;

function pointer(
  target: Element,
  type: string,
  point: Point,
  init: PointerEventInit = {},
): boolean {
  return target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: point.x,
      clientY: point.y,
      screenX: point.x + screenX,
      screenY: point.y + screenY,
      pointerId: MOUSE,
      pointerType: "mouse",
      isPrimary: true,
      ...init,
    }),
  );
}

function mouse(target: Element, type: string, point: Point, init: MouseEventInit = {}): boolean {
  return target.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      detail: 1,
      clientX: point.x,
      clientY: point.y,
      screenX: point.x + screenX,
      screenY: point.y + screenY,
      ...init,
    }),
  );
}

export function press(target: Element, point: Point): void {
  pointer(target, "pointerdown", point, { button: 0, buttons: 1, pressure: 0.5 });
  mouse(target, "mousedown", point, { button: 0, buttons: 1 });
}

export function release(target: Element, point: Point): void {
  pointer(target, "pointerup", point, { button: 0 });
  mouse(target, "mouseup", point, { button: 0 });
}

/** The whole sequence, because many widgets act on pointerdown or mousedown rather than click. */
export function click(target: Element, point: Point): void {
  press(target, point);
  release(target, point);
  if (target.isConnected) {
    mouse(target, "click", point);
  }
}

export function contextMenu(target: Element, point: Point): boolean {
  return !pointer(target, "contextmenu", point, { button: 2 });
}

/** Tracks what is hovered, so enter and leave events pair up the way a real mouse makes them. */
export class Hover {
  private target: Element | null = null;

  move(target: Element | null, point: Point, buttons = 0): void {
    if (target !== this.target) {
      this.change(target, point);
    }
    if (target) {
      pointer(target, "pointermove", point, { buttons });
      mouse(target, "mousemove", point, { buttons });
    }
  }

  private change(target: Element | null, point: Point): void {
    const previous = this.target;
    this.target = target;
    const now = new Set(target ? [target, ...ancestors(target)] : []);
    if (previous?.isConnected) {
      pointer(previous, "pointerout", point, { relatedTarget: target });
      mouse(previous, "mouseout", point, { relatedTarget: target });
    }
    const before = previous ? [previous, ...ancestors(previous)] : [];
    for (const element of before) {
      if (!now.has(element)) {
        element.removeAttribute(HOVER_ATTRIBUTE);
        pointer(element, "pointerleave", point, { bubbles: false });
        mouse(element, "mouseleave", point, { bubbles: false });
      }
    }
    if (target) {
      pointer(target, "pointerover", point, { relatedTarget: previous });
      mouse(target, "mouseover", point, { relatedTarget: previous });
    }
    for (const element of [...now].reverse()) {
      if (!before.includes(element)) {
        element.setAttribute(HOVER_ATTRIBUTE, "");
        pointer(element, "pointerenter", point, { bubbles: false });
        mouse(element, "mouseenter", point, { bubbles: false });
      }
    }
  }
}

export const HOVER_ATTRIBUTE = "data-pad-hover";
