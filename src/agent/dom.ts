import { type Rect } from "../shared/geometry.ts";

/** Marks elements Pad Mode adds, so it never treats its own UI as part of the page. */
export const HOST_TAG = "pad-mode-ui";

export function shadowOf(element: Element): ShadowRoot | null {
  if (element.shadowRoot) {
    return element.shadowRoot;
  }
  // Only custom elements are worth asking about: this call is slow, and most closed roots are there.
  return element instanceof HTMLElement && element.localName.includes("-") && "dom" in chrome
    ? chrome.dom.openOrClosedShadowRoot(element)
    : null;
}

const ROOTS_LIFETIME_MS = 400;
let roots: (Document | ShadowRoot)[] = [];
let rootsAt = -Infinity;

/** The document and every shadow root in it. Remembered briefly, since finding them is a full walk. */
export function allRoots(): readonly (Document | ShadowRoot)[] {
  const now = performance.now();
  if (now - rootsAt > ROOTS_LIFETIME_MS) {
    roots = [document];
    for (const root of roots) {
      for (const element of root.querySelectorAll("*")) {
        const shadow = element.localName === HOST_TAG ? null : shadowOf(element);
        if (shadow) {
          roots.push(shadow);
        }
      }
    }
    rootsAt = now;
  }
  return roots;
}

export function forgetRoots(): void {
  rootsAt = -Infinity;
}

export function queryAll(selector: string): Element[] {
  return allRoots().flatMap((root) => Array.from(root.querySelectorAll(selector)));
}

/** The parent as rendered: through slots and out of shadow roots. */
export function parentOf(element: Element): Element | null {
  if (element.assignedSlot) {
    return element.assignedSlot;
  }
  if (element.parentElement) {
    return element.parentElement;
  }
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

export function* ancestors(element: Element): Generator<Element> {
  for (let parent = parentOf(element); parent; parent = parentOf(parent)) {
    yield parent;
  }
}

export function closest(element: Element, selector: string): Element | null {
  if (element.matches(selector)) {
    return element;
  }
  for (const parent of ancestors(element)) {
    if (parent.matches(selector)) {
      return parent;
    }
  }
  return null;
}

export function containsDeep(outer: Element, inner: Element): boolean {
  if (outer === inner) {
    return true;
  }
  for (const parent of ancestors(inner)) {
    if (parent === outer) {
      return true;
    }
  }
  return false;
}

/** The element really at a point, looking inside shadow roots. */
export function hit(x: number, y: number): Element | null {
  let element = document.elementFromPoint(x, y);
  while (element) {
    const inner = shadowOf(element)?.elementFromPoint(x, y);
    if (!inner || inner === element) {
      return element;
    }
    element = inner;
  }
  return element;
}

export function viewport(): Rect {
  return { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
}

export function isVisible(element: Element): boolean {
  return element.checkVisibility({
    opacityProperty: true,
    visibilityProperty: true,
    contentVisibilityAuto: true,
  });
}

export function activeElement(): Element | null {
  let active = document.activeElement;
  while (active) {
    const inner = shadowOf(active)?.activeElement;
    if (!inner) {
      return active;
    }
    active = inner;
  }
  return active;
}

/** Collapsed visible text, falling back to the attributes that name an element. */
export function nameOf(element: Element): string {
  const labelledBy = element.getAttribute("aria-labelledby");
  const root = element.getRootNode();
  const labelled =
    labelledBy && (root instanceof Document || root instanceof ShadowRoot)
      ? root.getElementById(labelledBy.split(" ")[0] ?? "")?.textContent
      : null;
  const label =
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
      ? (element.labels?.[0]?.textContent ?? element.getAttribute("placeholder") ?? element.name)
      : null;
  const name =
    element.getAttribute("aria-label") ??
    labelled ??
    label ??
    (element.textContent?.trim() ||
      element.getAttribute("title") ||
      element.querySelector("img[alt]")?.getAttribute("alt") ||
      "");
  return name.replace(/\s+/g, " ").trim().slice(0, 80);
}
