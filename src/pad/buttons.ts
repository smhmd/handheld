/** Buttons in the order of the W3C standard mapping, named by their Xbox labels. */
export const BUTTONS = [
  "a",
  "b",
  "x",
  "y",
  "lb",
  "rb",
  "lt",
  "rt",
  "view",
  "menu",
  "l3",
  "r3",
  "up",
  "down",
  "left",
  "right",
] as const;

export type Button = (typeof BUTTONS)[number];
export type Direction = "up" | "down" | "left" | "right";

export function isDirection(button: Button): button is Direction {
  return button === "up" || button === "down" || button === "left" || button === "right";
}
