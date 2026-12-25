import { type Button } from "../pad/buttons.ts";

/** Things a button can do on a page. The labels are what settings and the menu show. */
export const ACTIONS = {
  activate: "Select",
  back: "Back",
  secondary: "Open in background tab",
  launcher: "Search and go",
  "site-search": "Search this site",
  "previous-tab": "Previous tab",
  "next-tab": "Next tab",
  "next-region": "Next part of page",
  menu: "Quick menu",
  cursor: "Free cursor",
  forward: "Forward",
  reload: "Reload",
  "close-tab": "Close tab",
  "reopen-tab": "Reopen closed tab",
  "new-tab": "New tab",
  none: "Nothing",
} as const;

export type ActionId = keyof typeof ACTIONS;

/** The D-pad, sticks and triggers are analog or directional, so they keep their jobs. */
export type BindableButton = Exclude<Button, "up" | "down" | "left" | "right" | "lt" | "rt">;
export type Bindings = Record<BindableButton, ActionId>;

export const DEFAULT_BINDINGS: Bindings = {
  a: "activate",
  b: "back",
  x: "secondary",
  y: "launcher",
  lb: "previous-tab",
  rb: "next-tab",
  view: "next-region",
  menu: "menu",
  l3: "site-search",
  r3: "cursor",
};

export const ACTION_IDS = Object.keys(ACTIONS).filter((id): id is ActionId => id in ACTIONS);

export const BINDABLE_BUTTONS = Object.keys(DEFAULT_BINDINGS).filter(
  (button): button is BindableButton => button in DEFAULT_BINDINGS,
);
