import { ask } from "../shared/messages.ts";
import { attachStyle, type OwnedSheet } from "./dom.ts";

/**
 * Full screen for pages that may not ask for it. Browsers want a click first, a press only counts as
 * one where the site lets its pages read the controller, and nobody else can click for it. So the
 * browser's window takes the whole screen, and the player the whole window.
 */

const FILLED = "data-handheld-filled";
const STYLE = `[${FILLED}] {
  position: fixed !important; inset: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important;
  width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important;
  background: #000 !important; transform: none !important;
}
video[${FILLED}], [${FILLED}] video { width: 100% !important; height: 100% !important; object-fit: contain !important; }`;

let sheet: OwnedSheet | null = null;
let filled: HTMLElement | null = null;
let isListening = false;

/** What has the whole screen, whichever way it got it. */
export function fullElement(): Element | null {
  return document.fullscreenElement ?? (filled?.isConnected ? filled : null);
}

/** Answers whether it worked. In a frame it cannot: the page around it stays as it is. */
export async function fill(player: Element): Promise<boolean> {
  if (window !== top || !(player instanceof HTMLElement) || player.popover !== null) {
    return false;
  }
  sheet ??= attachStyle(document, STYLE);
  filled = player;
  player.setAttribute(FILLED, "");
  // The top layer is over everything, whatever the page has around its player.
  player.popover = "manual";
  player.showPopover();
  if (!isListening) {
    isListening = true;
    // Gone from sight, the window would stay as it is with no video in it.
    addEventListener("pagehide", empty);
    document.addEventListener("visibilitychange", () => document.hidden && empty());
    addEventListener("keydown", ({ key, isTrusted }) => isTrusted && key === "Escape" && empty());
  }
  await ask("tab", { action: { type: "fill-window", isOn: true } });
  return true;
}

export function empty(): void {
  if (!filled) {
    return;
  }
  filled.removeAttribute(FILLED);
  filled.popover = null;
  filled = null;
  void ask("tab", { action: { type: "fill-window", isOn: false } });
  document.dispatchEvent(new Event("fullscreenchange"));
}

export async function leaveFull(): Promise<void> {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
  }
  empty();
}
