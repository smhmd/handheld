import { type Rect } from "../shared/geometry.ts";

/** Marks elements Handheld adds, so it never treats its own UI as part of the page. */
export const HOST_TAG = "handheld-ui";

export interface OwnedSheet {
  /** The underlying stylesheet, so callers can exclude it when scanning a root. */
  sheet(): CSSStyleSheet | null;
  set(css: string): void;
  setDisabled(disabled: boolean): void;
}

const ownSheets = new WeakSet<CSSStyleSheet>();
const ownStyles = new WeakSet<Node>();

/** Whether a stylesheet is one of ours rather than the page's. */
export function isOwnSheet(sheet: CSSStyleSheet): boolean {
  return ownSheets.has(sheet) || (sheet.ownerNode !== null && ownStyles.has(sheet.ownerNode));
}

/** Reads `adoptedStyleSheets` safely: Firefox content scripts throw on Xray ObservableArrays. */
export function adoptedStyleSheetsOf(root: Document | ShadowRoot): readonly CSSStyleSheet[] {
  try {
    return [...root.adoptedStyleSheets];
  } catch {
    return [];
  }
}

/**
 * Attaches a stylesheet to a document or shadow root. Prefers constructable stylesheets so page
 * CSP does not block them, falling back to `<style>` when Firefox's Xray wrapper rejects
 * `adoptedStyleSheets` (Bug 1827104).
 */
export function attachStyle(
  root: Document | ShadowRoot,
  css: string,
  disabled = false,
): OwnedSheet {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    sheet.disabled = disabled;
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    ownSheets.add(sheet);
    return {
      sheet: () => sheet,
      set: (next) => sheet.replaceSync(next),
      setDisabled: (off) => {
        sheet.disabled = off;
      },
    };
  } catch {
    const style = document.createElement("style");
    ownStyles.add(style);
    style.textContent = css;
    if (disabled) {
      style.media = "not all";
    }
    const target = root instanceof Document ? (root.head ?? root.documentElement) : root;
    target?.append(style);
    return {
      sheet: () => style.sheet,
      set: (next) => {
        style.textContent = next;
      },
      setDisabled: (off) => {
        style.media = off ? "not all" : "";
      },
    };
  }
}

export function shadowOf(element: Element): ShadowRoot | null {
  if (element.shadowRoot) {
    return element.shadowRoot;
  }
  // Only custom elements are worth asking about: this call is slow, and most closed roots are there.
  if (!(element instanceof HTMLElement) || !element.localName.includes("-")) {
    return null;
  }
  if (IS_FIREFOX) {
    return element.openOrClosedShadowRoot ?? null;
  }
  return "dom" in chrome ? chrome.dom.openOrClosedShadowRoot(element) : null;
}

const ROOTS_LIFETIME_MS = 400;
let roots: (Document | ShadowRoot)[] = [];
let rootsAt = -Infinity;
/** The same shadow roots by their host. */
let shadowRoots = new Map<Element, ShadowRoot>();

/** The document and every shadow root in it. Remembered briefly, since finding them is a full walk. */
export function allRoots(): readonly (Document | ShadowRoot)[] {
  const now = performance.now();
  if (now - rootsAt > ROOTS_LIFETIME_MS) {
    roots = [document];
    shadowRoots = new Map();
    for (const root of roots) {
      for (const element of root.querySelectorAll("*")) {
        const shadow = element.localName === HOST_TAG ? null : shadowOf(element);
        if (shadow) {
          roots.push(shadow);
          shadowRoots.set(element, shadow);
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

let isUnchanged = false;
const additions = new MutationObserver(() => {
  isUnchanged = false;
  // One change is all there is to know until the next walk.
  additions.disconnect();
});

/** For looking in regularly: walks the page again only if something was added to it since last time. */
export function refreshRoots(): void {
  if (isUnchanged) {
    rootsAt = performance.now();
    return;
  }
  forgetRoots();
  for (const root of allRoots()) {
    additions.observe(root, { childList: true, subtree: true });
  }
  isUnchanged = true;
}

export function queryAll(selector: string): Element[] {
  return allRoots().flatMap((root) => Array.from(root.querySelectorAll(selector)));
}

/** The children as rendered: a shadow root's in place of its host's, and what a slot was given. */
export function childrenOf(element: Element): ArrayLike<Element> & Iterable<Element> {
  if (element instanceof HTMLSlotElement) {
    const given = element.assignedElements();
    return given.length > 0 ? given : element.children;
  }
  const root = shadowRoots.get(element);
  return root ? root.children : element.children;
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

/** What pages mark as a post. */
export const POST = "article, [role=article]";
/** How many wrappers of its own a post may have within its feed. */
const POST_WRAPPERS = 4;

/** The post an element is in, where the page marks its posts as such. A page's only one is its text. */
export function postAround(element: Element): Element | null {
  const post = closest(element, POST);
  let current = post;
  for (let steps = 0; current?.parentElement && steps < POST_WRAPPERS; steps += 1) {
    const self = current;
    const hasPeer = Array.from(current.parentElement.children).some(
      (sibling) =>
        sibling !== self && (sibling.matches(POST) || sibling.querySelector(POST) !== null),
    );
    if (hasPeer) {
      return post;
    }
    current = current.parentElement;
  }
  return null;
}
