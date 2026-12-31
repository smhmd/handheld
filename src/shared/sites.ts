import { type SiteMode } from "./settings.ts";

/** The choice there is for each site, with what comes of it. */
export const SITE_MODES: Record<SiteMode, { label: string; meaning: string }> = {
  auto: { label: "Auto", meaning: "Enabled, except in games." },
  on: { label: "Enabled", meaning: "Enabled, even in games." },
  off: { label: "Disabled", meaning: "The site gets the controller." },
};

export const isSiteMode = (key: string): key is SiteMode => key in SITE_MODES;

/** Services that take the pad themselves, before any page script has had time to show it. */
const NATIVE_PAD = [
  /^play\.geforcenow\.com\//,
  /^(www\.)?xbox\.com\/[^/]+\/play(\/|$|\?)/,
  /^(www\.)?xbox\.com\/play(\/|$|\?)/,
  /^luna\.amazon\.[a-z.]+\//,
  /^cloud\.boosteroid\.com\//,
];

/** `address` is the host and path, without a scheme. */
export function usesPadNatively(address: string): boolean {
  return NATIVE_PAD.some((pattern) => pattern.test(address));
}

/** The site a saved choice is under. One for example.com covers www.example.com, unless that has its own. */
export function savedSite(host: string, sites: Record<string, SiteMode>): string | undefined {
  const parts = host.split(".");
  return parts.map((_, start) => parts.slice(start).join(".")).find((site) => sites[site]);
}

export function siteMode(host: string, sites: Record<string, SiteMode>): SiteMode {
  return sites[savedSite(host, sites) ?? host] ?? "auto";
}

/** Netflix breaks playback with an error when a script moves `currentTime`. */
export function seeksWithKeys(host: string): boolean {
  return /(^|\.)netflix\.com$/.test(host);
}
