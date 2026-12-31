const SITES = { origins: ["<all_urls>"] };

/** People can take the access back, or limit it to a click, in the browser's own settings. */
export function hasSiteAccess(): Promise<boolean> {
  return chrome.permissions.contains(SITES);
}

/** Browsers only show their question after a real click. */
export function requestSiteAccess(): Promise<boolean> {
  return chrome.permissions.request(SITES).catch(() => false);
}
