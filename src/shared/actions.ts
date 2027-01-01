import { type Button } from "../pad/buttons.ts";

/** Things a button can do. The labels are what settings, prompts and the menu show. */
export const ACTIONS = {
  activate: "Select",
  back: "Back",
  "look-inside": "Peek",
  "site-search": "Search",
  "next-region": "Next section",
  top: "Back to top",
  cursor: "Cursor",
  menu: "Menu",
  background: "Open in new tab",
  launcher: "Tabs and bookmarks",
  "previous-tab": "Previous tab",
  "next-tab": "Next tab",
  "new-tab": "New tab",
  "close-tab": "Close tab",
  "reopen-tab": "Reopen closed tab",
  forward: "Forward",
  reload: "Reload page",
  bookmark: "Bookmark page",
  none: "Nothing",
} as const;

/** The bumpers are the browser's, whatever else has the pad. */
export function isBumper(button: Button): button is "lb" | "rb" {
  return button === "lb" || button === "rb";
}

export type ActionId = keyof typeof ACTIONS;

/** The D-pad, sticks and triggers are analog or directional, so they keep their jobs. */
export type BindableButton = Exclude<Button, "up" | "down" | "left" | "right" | "lt" | "rt">;
export type Bindings = Record<BindableButton, ActionId>;

/** A tap acts on the page. */
export const DEFAULT_TAPS: Bindings = {
  a: "activate",
  b: "back",
  x: "look-inside",
  y: "site-search",
  lb: "previous-tab",
  rb: "next-tab",
  view: "next-region",
  menu: "menu",
  l3: "top",
  r3: "cursor",
};

/**
 * Holding acts on the browser. A button with a hold can only act once it is released, so the ones
 * used most, or in bursts, have none.
 */
export const DEFAULT_HOLDS: Bindings = {
  a: "none",
  b: "close-tab",
  x: "background",
  y: "launcher",
  lb: "none",
  rb: "none",
  view: "new-tab",
  menu: "reopen-tab",
  l3: "none",
  r3: "none",
};

export const ACTION_IDS = Object.keys(ACTIONS).filter((id): id is ActionId => id in ACTIONS);

export const BINDABLE_BUTTONS = Object.keys(DEFAULT_TAPS).filter(
  (button): button is BindableButton => button in DEFAULT_TAPS,
);

export function isBindable(button: Button): button is BindableButton {
  return button in DEFAULT_TAPS;
}

/** What the browser does, wherever the user is and whatever is open. */
export function isBrowserAction(action: ActionId): boolean {
  return /^(previous|next|close|reopen|new)-tab$/.test(action);
}

export function isTabSwitch(action: ActionId): action is "previous-tab" | "next-tab" {
  return action === "previous-tab" || action === "next-tab";
}
