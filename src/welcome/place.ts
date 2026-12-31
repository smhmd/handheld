import { describePlace, type Place } from "../shared/environment.ts";

interface Brands {
  brands?: { brand: string }[];
}

/** Firefox only. */
interface BrowserInfo {
  getBrowserInfo?: () => Promise<{ name: string }>;
}

export async function findPlace(): Promise<Place> {
  const runtime: typeof chrome.runtime & BrowserInfo = chrome.runtime;
  const [{ os }, info] = await Promise.all([runtime.getPlatformInfo(), runtime.getBrowserInfo?.()]);
  const { userAgentData }: Navigator & { userAgentData?: Brands } = navigator;
  return describePlace({
    isFirefox: IS_FIREFOX,
    userAgent: navigator.userAgent,
    brands: userAgentData?.brands?.map(({ brand }) => brand) ?? [],
    os,
    browserName: info?.name,
    hasGamepads: "getGamepads" in navigator,
  });
}
