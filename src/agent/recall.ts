import { nameOf } from "./dom.ts";

/**
 * Remembers where focus was on each page of this tab, so going back returns to the same item. Kept
 * in the page's own session storage: it goes away with the tab and never leaves the site.
 */

const KEY = "pad-mode:focus";
const MAX_PAGES = 30;

interface Trace {
  url: string;
  href: string;
  name: string;
}

function load(): Trace[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter(
          (saved): saved is Trace =>
            typeof saved === "object" &&
            saved !== null &&
            "url" in saved &&
            "href" in saved &&
            "name" in saved,
        )
      : [];
  } catch {
    return [];
  }
}

function trace(element: Element): Trace {
  return {
    url: location.href,
    href: element instanceof HTMLAnchorElement ? element.href : "",
    name: nameOf(element),
  };
}

export function remember(element: Element): void {
  const others = load().filter(({ url }) => url !== location.href);
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...others, trace(element)].slice(-MAX_PAGES)));
  } catch {
    // Storage is blocked or full. Going back will start at the top instead.
  }
}

export function recall<T extends { item: Element }>(targets: readonly T[]): T | null {
  const saved = load().find(({ url }) => url === location.href);
  if (!saved || (!saved.href && !saved.name)) {
    return null;
  }
  const traces = targets.map((target) => ({ target, ...trace(target.item) }));
  const found =
    traces.find(({ href, name }) => href === saved.href && name === saved.name) ??
    // Names can tell the time: "2 minutes ago".
    traces.find(({ href }) => href !== "" && href === saved.href);
  return found?.target ?? null;
}
