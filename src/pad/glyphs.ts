import { type Button } from "./buttons.ts";

export type PadFamily = "xbox" | "playstation" | "nintendo" | "steamdeck";

/** What a prompt can show: a real button, or a group of inputs. */
export type GlyphName = Button | "dpad" | "ls" | "rs";

/** Pad ids carry the USB vendor id, in a format that differs between platforms, or a name. */
export function detectFamily(id: string): PadFamily {
  if (/054c|playstation|dualshock|dualsense/i.test(id)) {
    return "playstation";
  }
  if (/057e|nintendo|joy-?con|switch pro|pro controller/i.test(id)) {
    return "nintendo";
  }
  return "xbox";
}

const SHARED: Partial<Record<GlyphName, string>> = {
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
  dpad: "D-pad",
  ls: "Left stick",
  rs: "Right stick",
};

const LABELS: Record<PadFamily, Partial<Record<GlyphName, string>>> = {
  xbox: {
    a: "A",
    b: "B",
    x: "X",
    y: "Y",
    lb: "LB",
    rb: "RB",
    lt: "LT",
    rt: "RT",
    view: "View",
    menu: "Menu",
    l3: "LS",
    r3: "RS",
  },
  playstation: {
    a: "✕",
    b: "○",
    x: "□",
    y: "△",
    lb: "L1",
    rb: "R1",
    lt: "L2",
    rt: "R2",
    view: "Create",
    menu: "Options",
    l3: "L3",
    r3: "R3",
  },
  nintendo: {
    a: "B",
    b: "A",
    x: "Y",
    y: "X",
    lb: "L",
    rb: "R",
    lt: "ZL",
    rt: "ZR",
    view: "−",
    menu: "+",
    l3: "L3",
    r3: "R3",
  },
  steamdeck: {
    a: "A",
    b: "B",
    x: "X",
    y: "Y",
    lb: "L1",
    rb: "R1",
    lt: "L2",
    rt: "R2",
    view: "View",
    menu: "Menu",
    l3: "L3",
    r3: "R3",
  },
};

const SWAPPED: Partial<Record<GlyphName, GlyphName>> = { a: "b", b: "a", x: "y", y: "x" };

/**
 * The label printed on the pad for a logical button. `swapped` matches the reader's option: the
 * logical "a" then sits where "b" is printed.
 */
export function glyphLabel(name: GlyphName, family: PadFamily, swapped: boolean): string {
  const physical = (swapped ? SWAPPED[name] : undefined) ?? name;
  return LABELS[family][physical] ?? SHARED[physical] ?? physical;
}

/** Position on the pad, used for the classic face-button colours. */
export function physicalButton(name: GlyphName, swapped: boolean): GlyphName {
  return (swapped ? SWAPPED[name] : undefined) ?? name;
}
