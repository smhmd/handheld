import { type TabAction } from "../shared/messages.ts";
import { pushLog } from "./log.ts";

const ZOOMS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];

function note(text: string): void {
  if (import.meta.env.MODE !== "production") {
    void pushLog({ weight: 1, text });
  }
}

async function switchBy(tab: chrome.tabs.Tab, by: -1 | 1): Promise<void> {
  const tabs = (await chrome.tabs.query({ windowId: tab.windowId })).toSorted(
    (a, b) => a.index - b.index,
  );
  if (tabs.length < 2) {
    return;
  }
  const at = tabs.findIndex((candidate) => candidate.id === tab.id);
  const current = at === -1 ? tab.index : at;
  const next = tabs[(current + by + tabs.length) % tabs.length];
  if (next?.id !== undefined && next.id !== tab.id) {
    note(`tab ${current + 1} -> ${tabs.indexOf(next) + 1} of ${tabs.length}`);
    await chrome.tabs.update(next.id, { active: true });
  }
}

/** Closing the last tab would close the browser, which strands a controller user. */
async function close(tabId: number): Promise<boolean> {
  const tabs = await chrome.tabs.query({});
  const start = chrome.runtime.getURL("start.html");
  if (tabs.length === 1) {
    if (tabs[0]?.url === start) {
      return false;
    }
    await chrome.tabs.create({ url: start });
  }
  await chrome.tabs.remove(tabId);
  return true;
}

async function search(query: string, background: boolean, tab: chrome.tabs.Tab): Promise<void> {
  if (!background) {
    await chrome.search.query({ text: query, tabId: tab.id });
    return;
  }
  const opened = await chrome.tabs.create({
    active: false,
    index: tab.index + 1,
    openerTabId: tab.id,
    url: "about:blank",
  });
  await chrome.search.query({ text: query, tabId: opened.id });
}

async function zoom(tabId: number, by: -1 | 0 | 1): Promise<string> {
  const current = await chrome.tabs.getZoom(tabId);
  const nearest = ZOOMS.reduce((best, level) =>
    Math.abs(level - current) < Math.abs(best - current) ? level : best,
  );
  const next = by === 0 ? current : (ZOOMS[ZOOMS.indexOf(nearest) + by] ?? nearest);
  if (by !== 0) {
    await chrome.tabs.setZoom(tabId, next);
  }
  return `${Math.round(next * 100)}%`;
}

const aheadKey = (tabId: number): string => `ahead-${tabId}`;

/** Pages only know their own site's history, so what the pad went back from is counted here. */
async function pagesAhead(tabId: number): Promise<number> {
  const key = aheadKey(tabId);
  const { [key]: count } = await chrome.storage.session.get(key);
  return typeof count === "number" ? count : 0;
}

async function toggleBookmark(tab: chrome.tabs.Tab): Promise<void> {
  const [existing] = await chrome.bookmarks.search({ url: tab.url });
  if (existing) {
    await chrome.bookmarks.remove(existing.id);
  } else {
    await chrome.bookmarks.create({ title: tab.title, url: tab.url });
  }
}

/** Closes a tab that another one opened. Answers whether it did. */
async function returnToOpener({ id, openerTabId }: chrome.tabs.Tab): Promise<boolean> {
  if (id === undefined || openerTabId === undefined) {
    return false;
  }
  await chrome.tabs.update(openerTabId, { active: true });
  await chrome.tabs.remove(id);
  return true;
}

const stateKey = (windowId: number): string => `window-${windowId}`;

/** A window that had the whole screen before keeps it, as on a handheld. */
async function fillWindow(windowId: number, isOn: boolean): Promise<void> {
  const key = stateKey(windowId);
  if (isOn) {
    const { state } = await chrome.windows.get(windowId);
    await chrome.storage.session.set({ [key]: state });
    await chrome.windows.update(windowId, { state: "fullscreen" });
    return;
  }
  const { [key]: before } = await chrome.storage.session.get(key);
  await chrome.storage.session.remove(key);
  if (before === "normal" || before === "maximized") {
    await chrome.windows.update(windowId, { state: before });
  }
}

/** Answers false if there was nothing to do. */
export async function runTabAction(
  action: TabAction,
  tab: chrome.tabs.Tab,
): Promise<string | boolean | null> {
  if (tab.id === undefined) {
    return false;
  }
  switch (action.type) {
    case "previous":
      await switchBy(tab, -1);
      break;
    case "next":
      await switchBy(tab, 1);
      break;
    case "close":
      return close(action.tabId ?? tab.id);
    case "reopen":
      await chrome.sessions.restore();
      break;
    case "go-back":
      // Rejects when there is no page to go back to.
      await chrome.tabs.goBack(tab.id).catch(() => returnToOpener(tab));
      break;
    case "new":
      if (tab.url?.startsWith("chrome://newtab")) {
        // An empty tab turns into the start page instead of getting one beside it.
        await chrome.tabs.update(tab.id, { url: chrome.runtime.getURL("start.html") });
        break;
      }
      await chrome.tabs.create({
        url: chrome.runtime.getURL("start.html"),
        openerTabId: tab.id,
        index: tab.index + 1,
      });
      break;
    case "activate":
      await chrome.tabs.update(action.tabId, { active: true });
      break;
    case "open":
      // Pages cannot be trusted to ask for anything but web addresses.
      if (!/^https?:/.test(action.url)) {
        return false;
      }
      if (action.background) {
        await chrome.tabs.create({
          url: action.url,
          active: false,
          openerTabId: tab.id,
          index: tab.index + 1,
        });
      } else {
        await chrome.tabs.update(tab.id, { url: action.url });
      }
      break;
    case "search":
      await search(action.query, action.background ?? false, tab);
      break;
    case "return-to-opener":
      return returnToOpener(tab);
    case "went": {
      const ahead = action.isNew ? 0 : await pagesAhead(tab.id);
      await chrome.storage.session.set({ [aheadKey(tab.id)]: Math.max(0, ahead - action.by) });
      break;
    }
    case "has-ahead":
      return (await pagesAhead(tab.id)) > 0;
    case "zoom":
      return zoom(tab.id, action.by);
    case "toggle-bookmark":
      await toggleBookmark(tab);
      break;
    case "fill-window":
      await fillWindow(tab.windowId, action.isOn);
      break;
    case "settings":
    case "welcome": {
      const page = action.type === "settings" ? "options.html" : "welcome.html";
      const url = chrome.runtime.getURL(page);
      const existing = (await chrome.tabs.query({ windowId: tab.windowId })).find(
        // The first run keeps its step after the #. Asking for it again starts it over.
        (candidate) => candidate.url?.split("#")[0] === url,
      );
      if (existing?.id !== undefined) {
        await chrome.tabs.update(existing.id, {
          active: true,
          ...(existing.url === url ? {} : { url }),
        });
      } else {
        await chrome.tabs.create({ url, openerTabId: tab.id, index: tab.index + 1 });
      }
      break;
    }
  }
  return null;
}
