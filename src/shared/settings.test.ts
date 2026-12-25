import { describe, expect, test } from "vite-plus/test";

import { detectFamily, glyphLabel } from "../pad/glyphs.ts";
import { DEFAULT_SETTINGS, parseSettings } from "./settings.ts";
import { siteMode, usesPadNatively } from "./sites.ts";

describe("stored settings", () => {
  test("junk falls back and numbers are clamped", () => {
    expect(parseSettings("nonsense")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ deadzone: 9, glyphs: "sega", haptics: "yes" })).toMatchObject({
      deadzone: 0.5,
      glyphs: "auto",
      haptics: true,
    });
  });

  test("the menu and select can never be bound away", () => {
    const { bindings } = parseSettings({ bindings: { menu: "none", a: "none" } });
    expect(Object.values(bindings)).toContain("menu");
    expect(Object.values(bindings)).toContain("activate");
  });
});

describe("sites", () => {
  test("a choice covers subdomains and the most specific one wins", () => {
    const sites = { "example.com": "off", "games.example.com": "on" } as const;
    expect(siteMode("www.example.com", sites)).toBe("off");
    expect(siteMode("games.example.com", sites)).toBe("on");
    expect(siteMode("notexample.com", sites)).toBe("auto");
  });

  test("cloud gaming is recognised, the rest of the same site is not", () => {
    expect(usesPadNatively("play.geforcenow.com/mall/")).toBe(true);
    expect(usesPadNatively("www.xbox.com/en-US/play/games/x")).toBe(true);
    expect(usesPadNatively("www.xbox.com/en-US/games/all-games")).toBe(false);
  });
});

describe("glyphs", () => {
  test.each([
    ["DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", "playstation"],
    ["Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)", "nintendo"],
    ["Xbox 360 Controller (XInput STANDARD GAMEPAD)", "xbox"],
    ["Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)", "xbox"],
  ])("%s", (id, family) => {
    expect(detectFamily(id)).toBe(family);
  });

  test("confirm shows the label under the thumb that presses it", () => {
    expect(glyphLabel("a", "nintendo", true)).toBe("A");
    expect(glyphLabel("a", "nintendo", false)).toBe("B");
    expect(glyphLabel("a", "playstation", false)).toBe("✕");
  });
});
