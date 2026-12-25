import { type SiteMode } from "./settings.ts";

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

/** The most specific saved choice for a host, so a choice for example.com covers www.example.com. */
export function siteMode(host: string, sites: Record<string, SiteMode>): SiteMode {
  const parts = host.split(".");
  for (let start = 0; start < parts.length; start += 1) {
    const mode = sites[parts.slice(start).join(".")];
    if (mode) {
      return mode;
    }
  }
  return "auto";
}

/** Netflix breaks playback with an error when a script moves `currentTime`. */
export function seeksWithKeys(host: string): boolean {
  return /(^|\.)netflix\.com$/.test(host);
}
