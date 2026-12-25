import { type PadFamily } from "../pad/glyphs.ts";
import { ACTION_IDS, BINDABLE_BUTTONS, DEFAULT_BINDINGS, type Bindings } from "./actions.ts";

/**
 * auto: yield when the page uses the pad itself. on: always Pad Mode, masking the pad from the
 * page. off: always passthrough.
 */
export type SiteMode = "auto" | "on" | "off";

export interface Settings {
  glyphs: "auto" | PadFamily;
  /** Whether the right-hand face button confirms. Auto follows the pad: on for Nintendo. */
  swapConfirm: "auto" | "on" | "off";
  /** What jumps between whole items. The other one reaches every control. */
  jump: "stick" | "dpad" | "off";
  deadzone: number;
  scrollSpeed: number;
  cursorSpeed: number;
  hudScale: number;
  promptBar: boolean;
  keyboard: boolean;
  haptics: boolean;
  sounds: boolean;
  bindings: Bindings;
  sites: Record<string, SiteMode>;
}

export const DEFAULT_SETTINGS: Settings = {
  glyphs: "auto",
  swapConfirm: "auto",
  jump: "stick",
  deadzone: 0.18,
  scrollSpeed: 1,
  cursorSpeed: 1,
  hudScale: 1,
  promptBar: true,
  keyboard: true,
  haptics: true,
  sounds: false,
  bindings: DEFAULT_BINDINGS,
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

/** Stored settings may come from an older version, so every field is checked. */
export function parseSettings(stored: unknown): Settings {
  const raw = record(stored);
  const base = DEFAULT_SETTINGS;
  const rawBindings = record(raw["bindings"]);
  const bindings = { ...DEFAULT_BINDINGS };
  for (const button of BINDABLE_BUTTONS) {
    bindings[button] = pick(rawBindings[button], ACTION_IDS, DEFAULT_BINDINGS[button]);
  }
  // Without these there would be no way back into the settings by pad.
  if (!Object.values(bindings).includes("menu")) {
    bindings.menu = "menu";
  }
  if (!Object.values(bindings).includes("activate")) {
    bindings.a = "activate";
  }
  const sites: Record<string, SiteMode> = {};
  for (const [host, mode] of Object.entries(record(raw["sites"]))) {
    const valid = pick<SiteMode>(mode, ["auto", "on", "off"], "auto");
    if (valid !== "auto") {
      sites[host] = valid;
    }
  }
  return {
    glyphs: pick(raw["glyphs"], ["auto", "xbox", "playstation", "nintendo"], base.glyphs),
    swapConfirm: pick(raw["swapConfirm"], ["auto", "on", "off"], base.swapConfirm),
    jump: pick(raw["jump"], ["stick", "dpad", "off"], base.jump),
    deadzone: number(raw["deadzone"], 0.05, 0.5, base.deadzone),
    scrollSpeed: number(raw["scrollSpeed"], 0.4, 2.5, base.scrollSpeed),
    cursorSpeed: number(raw["cursorSpeed"], 0.4, 2.5, base.cursorSpeed),
    hudScale: number(raw["hudScale"], 0.8, 1.6, base.hudScale),
    promptBar: boolean(raw["promptBar"], base.promptBar),
    keyboard: boolean(raw["keyboard"], base.keyboard),
    haptics: boolean(raw["haptics"], base.haptics),
    sounds: boolean(raw["sounds"], base.sounds),
    bindings,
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
