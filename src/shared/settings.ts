import { type PadFamily } from "../pad/glyphs.ts";
import {
  ACTION_IDS,
  BINDABLE_BUTTONS,
  DEFAULT_HOLDS,
  DEFAULT_TAPS,
  type Bindings,
} from "./actions.ts";

/**
 * auto: yield when the page uses the pad itself. on: always Handheld, masking the pad from the
 * page. off: always passthrough.
 */
export type SiteMode = "auto" | "on" | "off";

export type HoldTime = "short" | "normal" | "long";

export interface Settings {
  glyphs: "auto" | PadFamily;
  /** Whether the right-hand face button confirms. Auto follows the pad: on for Nintendo. */
  swapConfirm: "auto" | "on" | "off";
  deadzone: number;
  scrollSpeed: number;
  cursorSpeed: number;
  hudScale: number;
  promptBar: boolean;
  keyboard: boolean;
  haptics: boolean;
  sounds: boolean;
  /** How long holding a button takes. */
  holdTime: HoldTime;
  taps: Bindings;
  holds: Bindings;
  sites: Record<string, SiteMode>;
}

export const DEFAULT_SETTINGS: Settings = {
  glyphs: "auto",
  swapConfirm: "auto",
  deadzone: 0.18,
  scrollSpeed: 1,
  cursorSpeed: 1,
  hudScale: 1,
  promptBar: true,
  keyboard: true,
  haptics: true,
  sounds: false,
  holdTime: "normal",
  taps: DEFAULT_TAPS,
  holds: DEFAULT_HOLDS,
  sites: {},
};

const KEY = "settings";

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.find((option) => option === value) ?? fallback;
}

function number(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function boolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? { ...value } : {};
}

function parseBindings(value: unknown, defaults: Bindings): Bindings {
  const raw = record(value);
  const bindings = { ...defaults };
  for (const button of BINDABLE_BUTTONS) {
    bindings[button] = pick(raw[button], ACTION_IDS, defaults[button]);
  }
  return bindings;
}

/** Stored settings may come from an older version, so every field is checked. */
export function parseSettings(stored: unknown): Settings {
  const raw = record(stored);
  const base = DEFAULT_SETTINGS;
  const taps = parseBindings(raw["taps"], DEFAULT_TAPS);
  const holds = parseBindings(raw["holds"], DEFAULT_HOLDS);
  const bound = [...Object.values(taps), ...Object.values(holds)];
  // Without these there would be no way back into the settings by pad.
  if (!bound.includes("menu")) {
    taps.menu = "menu";
  }
  if (!Object.values(taps).includes("activate")) {
    taps.a = "activate";
  }
  const sites: Record<string, SiteMode> = {};
  for (const [host, mode] of Object.entries(record(raw["sites"]))) {
    const valid = pick<SiteMode>(mode, ["auto", "on", "off"], "auto");
    if (valid !== "auto") {
      sites[host] = valid;
    }
  }
  return {
    glyphs: pick(
      raw["glyphs"],
      ["auto", "xbox", "playstation", "nintendo", "steamdeck"],
      base.glyphs,
    ),
    swapConfirm: pick(raw["swapConfirm"], ["auto", "on", "off"], base.swapConfirm),
    deadzone: number(raw["deadzone"], 0.05, 0.5, base.deadzone),
    scrollSpeed: number(raw["scrollSpeed"], 0.4, 2.5, base.scrollSpeed),
    cursorSpeed: number(raw["cursorSpeed"], 0.4, 2.5, base.cursorSpeed),
    hudScale: number(raw["hudScale"], 0.8, 1.6, base.hudScale),
    promptBar: boolean(raw["promptBar"], base.promptBar),
    keyboard: boolean(raw["keyboard"], base.keyboard),
    haptics: boolean(raw["haptics"], base.haptics),
    sounds: boolean(raw["sounds"], base.sounds),
    holdTime: pick(raw["holdTime"], ["short", "normal", "long"], base.holdTime),
    taps,
    holds,
    sites,
  };
}

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(KEY);
  return parseSettings(stored[KEY]);
}

export async function saveSettings(change: Partial<Settings>): Promise<void> {
  const current = await loadSettings();
  await chrome.storage.local.set({ [KEY]: { ...current, ...change } });
}

export async function setSiteMode(host: string, mode: SiteMode): Promise<void> {
  const { sites } = await loadSettings();
  await saveSettings({ sites: { ...sites, [host]: mode } });
}

type Changes = Record<string, chrome.storage.StorageChange>;

/** Returns a function that stops listening. */
export function onSettingsChange(listener: (settings: Settings) => void): () => void {
  const onChanged = (changes: Changes, area: string): void => {
    const change = changes[KEY];
    if (area === "local" && change) {
      listener(parseSettings(change.newValue));
    }
  };
  chrome.storage.onChanged.addListener(onChanged);
  return () => chrome.storage.onChanged.removeListener(onChanged);
}
