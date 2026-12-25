import { type Button } from "../pad/buttons.ts";

/** Things a button can do. The labels are what settings, prompts and the menu show. */
export const ACTIONS = {
  activate: "Select",
  back: "Back",
  "look-inside": "Look inside",
  "site-search": "Search",
  "next-region": "Next section",
  top: "Top",
  cursor: "Cursor",
  menu: "Menu",
  background: "New tab from link",
  launcher: "Address and tabs",
  "previous-tab": "Tab left",
  "next-tab": "Tab right",
  "new-tab": "New tab",
  "close-tab": "Close tab",
  "reopen-tab": "Reopen tab",
  forward: "Forward",
  reload: "Reload",
  bookmark: "Bookmark",
  none: "Nothing",
} as const;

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
