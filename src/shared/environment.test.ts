import { describe, expect, it } from "vite-plus/test";

import {
  type Connection,
  describePlace,
  helpFor,
  type Kind,
  kindsFor,
  noteFor,
  type Place,
} from "./environment.ts";

const firefoxOnMac: Place = {
  browser: "firefox",
  name: "Firefox",
  version: 162,
  system: "mac",
  hasGamepads: true,
};
const chromeOnMac: Place = { ...firefoxOnMac, browser: "chromium", name: "Chrome", version: 159 };

const ids = (place: Place, kind: Kind, connection: Connection): string[] =>
  helpFor(place, kind, connection).map(({ id }) => id);

/** Everything a person would read. */
const words = (place: Place, kind: Kind, connection: Connection): string =>
  JSON.stringify(helpFor(place, kind, connection));

describe("Firefox on a Mac", () => {
  it("sends an Xbox controller to Bluetooth and a PlayStation one to the cable", () => {
    expect(ids(firefoxOnMac, "xbox", "cable")[0]).toBe("pair");
    expect(ids(firefoxOnMac, "playstation", "bluetooth")[0]).toBe("use-cable");
  });

  it("never sends anyone to what they already have, or to what is known not to work", () => {
    expect(ids(firefoxOnMac, "playstation", "cable")).not.toContain("pair");
    expect(ids(firefoxOnMac, "xbox", "bluetooth")).not.toContain("use-cable");
    expect(ids(firefoxOnMac, "8bitdo", "cable")).not.toContain("pair");
  });

  it("has only another browser to offer for a Switch controller", () => {
    for (const connection of ["cable", "bluetooth"] as const) {
      expect(ids(firefoxOnMac, "switch", connection)).toEqual(["other-browser"]);
    }
  });

  it("puts an 8BitDo controller in macOS mode", () => {
    expect(ids(firefoxOnMac, "8bitdo", "bluetooth")[0]).toBe("mode");
    expect(words(firefoxOnMac, "8bitdo", "bluetooth")).toContain("to A");
  });
});

it("does not send people on Chrome to another browser", () => {
  for (const kind of kindsFor(chromeOnMac)) {
    expect(ids(chromeOnMac, kind, "cable")).not.toContain("other-browser");
  }
});

it("offers an Xbox-style controller by cable another way in, in Chrome on a Mac", () => {
  expect(words(chromeOnMac, "xbox", "cable")).toContain("other makers");
});

describe("Linux", () => {
  const commands = (place: Place): (string | undefined)[] =>
    helpFor({ ...place, system: "linux" }, "xbox", "cable")
      .map(({ command }) => command)
      .filter(Boolean);

  it("has the command for the browser in use", () => {
    expect(commands(chromeOnMac)).toEqual([
      "flatpak override --user --filesystem=/run/udev:ro com.google.Chrome",
    ]);
    expect(commands({ ...chromeOnMac, name: "Chromium" })).toContain(
      "sudo snap connect chromium:joystick",
    );
    expect(commands({ ...chromeOnMac, name: "Vivaldi" })).toEqual([]);
  });

  it("leaves out Firefox's Flatpak once that is fixed", () => {
    expect(commands({ ...firefoxOnMac, version: 157 })).toHaveLength(2);
    expect(commands({ ...firefoxOnMac, version: 158 })).toEqual([
      "sudo snap connect firefox:joystick",
    ]);
  });

  it("begins with Steam's layout on a handheld", () => {
    expect(ids({ ...chromeOnMac, system: "linux" }, "handheld", "cable")[0]).toBe("steam-deck");
  });
});

describe("Windows", () => {
  const windows: Place = { ...firefoxOnMac, system: "windows" };

  it("asks for a cable where Firefox loses the sticks over Bluetooth", () => {
    expect(ids(windows, "switch", "bluetooth")[0]).toBe("use-cable");
    expect(ids({ ...windows, browser: "chromium" }, "switch", "bluetooth")[0]).toBe("steam");
  });

  it("knows the handhelds that run it, which a Mac has no use for", () => {
    expect(ids(windows, "handheld", "cable")).toEqual(["ally", "legion", "steam", "restart"]);
    expect(kindsFor(firefoxOnMac)).not.toContain("handheld");
  });
});

it("says how to turn controllers back on, and nothing else, when they are off", () => {
  expect(ids({ ...firefoxOnMac, hasGamepads: false }, "switch", "cable")).toEqual(["turned-off"]);
});

it("never says never, nor raises its voice", () => {
  const systems = ["mac", "windows", "linux", "other"] as const;
  for (const place of [firefoxOnMac, chromeOnMac]) {
    for (const system of systems) {
      for (const kind of kindsFor({ ...place, system })) {
        for (const connection of ["cable", "bluetooth"] as const) {
          const text = words({ ...place, system }, kind, connection);
          expect(text).not.toMatch(/!|not supported|unsupported|will never|can never/i);
        }
      }
    }
  }
});

describe("a controller that does work", () => {
  const xbox = { id: "045e-0b13-Xbox Wireless Controller", mapping: "standard" };

  it("needs no note when all is well", () => {
    expect(noteFor(chromeOnMac, xbox)).toBeNull();
    expect(noteFor(firefoxOnMac, xbox)).toBeNull();
  });

  it("is pointed out when the browser does not know its layout", () => {
    expect(noteFor(chromeOnMac, { ...xbox, mapping: "" })).toContain("layout");
  });

  it("may be hidden from websites by a browser that resists fingerprinting", () => {
    expect(noteFor({ ...firefoxOnMac, name: "LibreWolf" }, xbox)).toContain("resistFingerprinting");
  });

  it("works better by cable in some places", () => {
    expect(noteFor({ ...firefoxOnMac, system: "linux" }, xbox)).toContain("cable");
    const pro = { id: "057e-2009-Pro Controller", mapping: "standard" };
    expect(noteFor({ ...firefoxOnMac, system: "windows" }, pro)).toContain("cable");
  });
});

it("recognizes browsers and systems", () => {
  const chromium = { isFirefox: false, os: "win", hasGamepads: true };
  expect(
    describePlace({
      ...chromium,
      userAgent: "Mozilla/5.0 Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0",
      brands: ["Chromium", "Microsoft Edge", "Not_A Brand"],
    }),
  ).toMatchObject({ browser: "chromium", name: "Edge", version: 159, system: "windows" });
  expect(
    describePlace({
      isFirefox: true,
      os: "linux",
      hasGamepads: true,
      userAgent: "Mozilla/5.0 (X11; Linux x86_64; rv:162.0) Gecko/20100101 Firefox/162.0",
      brands: [],
      browserName: "LibreWolf",
    }),
  ).toMatchObject({ browser: "firefox", name: "LibreWolf", version: 162, system: "linux" });
});
