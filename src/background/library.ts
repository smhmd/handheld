import { type Library, type LibraryItem } from "../shared/messages.ts";

const MAX_CARDS = 24;
const MAX_RESULTS = 12;

function isWeb(url: string | undefined): url is string {
  return url !== undefined && /^https?:/.test(url);
}

function tabItem(tab: chrome.tabs.Tab): LibraryItem | null {
  return tab.id === undefined
    ? null
    : {
        kind: "tab",
        title: tab.title ?? "",
        url: tab.url ?? "",
        tabId: tab.id,
        active: tab.active,
      };
}

function present<T>(value: T | null): value is T {
  return value !== null;
}

export async function readLibrary(windowId?: number): Promise<Library> {
  const [tabs, top, bookmarks] = await Promise.all([
    chrome.tabs.query(windowId === undefined ? { lastFocusedWindow: true } : { windowId }),
    chrome.topSites.get(),
    chrome.bookmarks.getRecent(MAX_CARDS),
  ]);
  return {
    tabs: tabs.map(tabItem).filter(present),
    top: top
      .filter(({ url }) => isWeb(url))
      .slice(0, MAX_CARDS)
      .map(({ title, url }) => ({ kind: "top", title, url })),
    bookmarks: bookmarks.flatMap(({ title, url }) =>
      isWeb(url) ? [{ kind: "bookmark" as const, title, url }] : [],
    ),
  };
}

/** Open tabs first, then bookmarks, then history, each page once. */
export function mergeResults(groups: LibraryItem[][]): LibraryItem[] {
  const seen = new Set<string>();
  return groups
    .flat()
    .filter(({ url }) => {
      const isNew = !seen.has(url);
      seen.add(url);
      return isNew;
    })
    .slice(0, MAX_RESULTS);
}

export async function find(query: string): Promise<LibraryItem[]> {
  const [tabs, bookmarks, history] = await Promise.all([
    chrome.tabs.query({}),
    chrome.bookmarks.search(query),
    chrome.history.search({ text: query, maxResults: MAX_RESULTS, startTime: 0 }),
  ]);
  const words = query.toLowerCase().split(/\s+/);
  const matches = ({ title, url }: LibraryItem): boolean =>
    words.every((word) => `${title} ${url}`.toLowerCase().includes(word));
  return mergeResults([
    tabs.map(tabItem).filter(present).filter(matches),
    bookmarks.flatMap(({ title, url }) =>
      isWeb(url) ? [{ kind: "bookmark" as const, title, url }] : [],
    ),
    history.flatMap(({ title, url }) =>
      isWeb(url) ? [{ kind: "history" as const, title: title ?? "", url }] : [],
    ),
  ]);
}
