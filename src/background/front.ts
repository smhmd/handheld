import { type Front } from "../shared/messages.ts";

/**
 * The page the controller is for. Asked of the browser each time, and never of a page: several can
 * be visible at once, and each would say it is the one.
 */

/** Browser pages and the stores, where extensions cannot run. */
export function isRestricted(url: string): boolean {
  return (
    (!/^(https?|file|about|data|blob):/.test(url) && !url.startsWith(chrome.runtime.getURL(""))) ||
    /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|addons\.mozilla\.org)/.test(
      url,
    )
  );
}

/** Null while no window of this browser has focus: whatever is pressed then is for someone else. */
export async function frontTab(): Promise<chrome.tabs.Tab | null> {
  const window = await chrome.windows.getLastFocused({ populate: true }).catch(() => null);
  return (window?.focused && window.tabs?.find(({ active }) => active)) || null;
}

export async function findFront(): Promise<Front | null> {
  const tab = await frontTab();
  return tab?.id === undefined
    ? null
    : { tabId: tab.id, isRestricted: isRestricted(tab.pendingUrl ?? tab.url ?? "") };
}

/** Calls back when another page may have come to the front. */
export function onFrontChange(listener: () => void): void {
  chrome.tabs.onActivated.addListener(listener);
  chrome.tabs.onRemoved.addListener(listener);
  chrome.windows.onFocusChanged.addListener(listener);
  chrome.tabs.onUpdated.addListener((_tabId, { url }, { active }) => {
    if (url !== undefined && active) {
      listener();
    }
  });
}
