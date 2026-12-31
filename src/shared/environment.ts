/**
 * Where Handheld is running, and what to try when a controller does nothing there. Browsers never say
 * that a controller is plugged in but unreadable, so this goes by what people say they have. Wording
 * says "try" where nobody has confirmed it. Firefox may well learn to read more of them, so it also
 * says "yet".
 */

export type System = "mac" | "windows" | "linux" | "other";
export type Kind = "xbox" | "playstation" | "switch" | "8bitdo" | "handheld" | "other";
export type Connection = "cable" | "bluetooth";

export interface Place {
  browser: "firefox" | "chromium";
  /** The browser's own name, such as "Edge". */
  name: string;
  version: number;
  system: System;
  /** False when `dom.gamepad.enabled` is off. */
  hasGamepads: boolean;
}

export interface Tip {
  id: string;
  title: string;
  text?: string;
  steps?: string[];
  /** To be typed into a terminal. */
  command?: string;
  link?: { label: string; url: string };
}

interface PlaceSource {
  isFirefox: boolean;
  userAgent: string;
  brands: readonly string[];
  /** As told by `runtime.getPlatformInfo`. */
  os: string;
  /** As told by Firefox's `runtime.getBrowserInfo`: "LibreWolf" for one. */
  browserName?: string | undefined;
  hasGamepads: boolean;
}

const SYSTEMS: Record<string, System> = { mac: "mac", win: "windows", linux: "linux" };
const BRANDS = ["Edge", "Brave", "Opera", "Vivaldi", "Chrome"];

export function describePlace(source: PlaceSource): Place {
  const { isFirefox, userAgent, brands, os, hasGamepads } = source;
  const brand = BRANDS.find((name) => brands.some((candidate) => candidate.includes(name)));
  return {
    browser: isFirefox ? "firefox" : "chromium",
    name: isFirefox ? (source.browserName ?? "Firefox") : (brand ?? "Chromium"),
    version: Number(/(?:Firefox|Chrome)\/(\d+)/.exec(userAgent)?.[1] ?? 0),
    system: SYSTEMS[os] ?? "other",
    hasGamepads,
  };
}

const FLATPAKS: Record<string, string> = {
  Firefox: "org.mozilla.firefox",
  Chrome: "com.google.Chrome",
  Chromium: "org.chromium.Chromium",
  Brave: "com.brave.Browser",
  Edge: "com.microsoft.Edge",
};
const SNAPS: Record<string, string> = { Firefox: "firefox", Chromium: "chromium" };
/** From here on, Firefox's Flatpak may see controllers without being told to. */
const FLATPAK_FIXED = 158;

const BLUETOOTH_SETTINGS: Record<System, string> = {
  mac: "Open System Settings, then Bluetooth, and choose the controller.",
  windows: "Open Settings, then Bluetooth & devices, then Add device, and choose the controller.",
  linux: "Open the Bluetooth settings and choose the controller.",
  other: "Open the Bluetooth settings and choose the controller.",
};

/** How to make each one show up for pairing. */
const PAIRING: Partial<Record<Kind, { steps: string[]; link?: Tip["link"] }>> = {
  xbox: {
    steps: [
      "Unplug the cable and press the Xbox button to turn the controller on.",
      "Hold the small pair button on its top edge until the Xbox button flashes fast.",
    ],
    link: { label: "Pairing an Xbox controller", url: "https://support.apple.com/en-us/111101" },
  },
  playstation: {
    steps: [
      "Unplug the cable. If the controller's lights are on, hold the PS button until they go out.",
      "Hold PS and Create together until the light flashes. On a PlayStation 4 controller, Create is called Share.",
    ],
    link: {
      label: "Pairing a PlayStation controller",
      url: "https://www.playstation.com/en-us/support/hardware/pair-dualsense-controller-bluetooth/",
    },
  },
  switch: {
    steps: ["Hold the small round button next to the USB port until the lights run."],
  },
  "8bitdo": {
    steps: ["Press Start to turn the controller on, then hold the pair button for three seconds."],
    link: { label: "8BitDo manuals", url: "https://manual.8bitdo.com/" },
  },
};

function pair(place: Place, kind: Kind, title: string, text?: string): Tip {
  const { steps, link } = PAIRING[kind] ?? {
    steps: ["Put the controller in pairing mode. Its manual says which buttons to hold."],
  };
  return {
    id: "pair",
    title,
    ...(text ? { text } : {}),
    steps: [...steps, BLUETOOTH_SETTINGS[place.system]],
    // The Xbox page is Apple's, and speaks of a Mac.
    ...(link && !(kind === "xbox" && place.system !== "mac") ? { link } : {}),
  };
}

const restart = (place: Place): Tip => ({
  id: "restart",
  title: `Restart ${place.name}`,
  text: "Quit it completely and open it again. It sometimes loses track of a controller that was unplugged or went to sleep.",
});

const otherBrowser = (title: string, text: string): Tip => ({ id: "other-browser", title, text });

const cableCheck: Tip = {
  id: "cable-check",
  title: "Try another cable",
  text: "Some cables only charge. The one that came with the controller is a safe choice.",
};

function firefoxOnMac(place: Place, kind: Kind, connection: Connection): Tip[] {
  const isCable = connection === "cable";
  switch (kind) {
    case "xbox":
      return [
        isCable
          ? pair(
              place,
              kind,
              "Try Bluetooth instead of the cable",
              "On a Mac, Firefox can't read Xbox controllers over a cable yet.",
            )
          : pair(place, kind, "Pair it again"),
        ...(isCable ? [] : [restart(place)]),
        otherBrowser(
          "Or try Chrome, Edge or Brave",
          "They have their own way of reading Xbox controllers on a Mac, over a cable too. Handheld works the same there.",
        ),
      ];
    case "playstation":
      return [
        isCable
          ? cableCheck
          : {
              id: "use-cable",
              title: "Connect it with a cable",
              text: "On a Mac, Firefox gets no input from a PlayStation 5 controller over Bluetooth yet. A cable works, and it is worth trying for a PlayStation 4 controller too.",
            },
        restart(place),
        otherBrowser(
          "Or try Chrome, Edge or Brave",
          "They can read PlayStation controllers over Bluetooth as well. Handheld works the same there.",
        ),
      ];
    case "switch":
      return [
        otherBrowser(
          "Use Chrome, Edge or Brave for this one",
          "On a Mac, Firefox can't read Switch controllers properly yet, over a cable or Bluetooth. Handheld works the same in those browsers.",
        ),
      ];
    case "8bitdo":
      return [
        {
          id: "mode",
          title: "Set it to macOS mode, with a cable",
          text: "Move the switch on the controller to A, then plug it in. Where the switch is differs between models. Avoid S, the Switch mode, which Firefox on a Mac can't read properly yet.",
          link: {
            label: "8BitDo on a Mac, by cable",
            url: "https://manual.8bitdo.com/pro2/pro2_usb_macos.html",
          },
        },
        otherBrowser(
          "Or try Chrome, Edge or Brave",
          "They can read more of its modes. Handheld works the same there.",
        ),
      ];
    default:
      return [
        isCable ? pair(place, kind, "Try Bluetooth instead of the cable") : useCable,
        otherMode,
        otherBrowser(
          "Or try Chrome, Edge or Brave",
          "On a Mac, they can read more controllers than Firefox can. Handheld works the same there.",
        ),
      ];
  }
}

const useCable: Tip = {
  id: "use-cable",
  title: "Try a cable instead of Bluetooth",
  text: "Use one that carries data. Some cables only charge.",
};

const otherMode: Tip = {
  id: "mode",
  title: "Try another mode",
  text: "Many controllers have a switch, or buttons to hold at the start, for Xbox, Switch or Mac mode. The manual has the list.",
};

function chromiumOnMac(place: Place, kind: Kind, connection: Connection): Tip[] {
  if (kind === "xbox" && connection === "cable") {
    return [
      cableCheck,
      pair(
        place,
        kind,
        "Try Bluetooth",
        `Xbox-style controllers from other makers often can't be read over a cable on a Mac. If yours has Bluetooth or another mode, try that.`,
      ),
      restart(place),
    ];
  }
  if (kind === "8bitdo") {
    const isCable = connection === "cable";
    return [
      {
        id: "mode",
        title: isCable ? "Set it to macOS mode" : "Set it to D mode",
        text: `Move the switch on the controller to ${isCable ? "A" : "D"}, then connect it again. Where the switch is differs between models.`,
        link: isCable
          ? {
              label: "8BitDo on a Mac, by cable",
              url: "https://manual.8bitdo.com/pro2/pro2_usb_macos.html",
            }
          : {
              label: "8BitDo on a Mac, by Bluetooth",
              url: "https://manual.8bitdo.com/pro2/pro2_bluetooth_apple.html",
            },
      },
      ...connect(place, kind, connection),
    ];
  }
  return connect(place, kind, connection);
}

/** What to try when nothing is known to be wrong. */
function connect(place: Place, kind: Kind, connection: Connection): Tip[] {
  return connection === "cable"
    ? [cableCheck, restart(place)]
    : [pair(place, kind, "Pair it again"), useCable, restart(place)];
}

const quitSteam: Tip = {
  id: "steam",
  title: "Quit Steam",
  text: "While it runs, Steam can turn a controller into a mouse and keyboard, and then the browser never sees it.",
};

function onWindows(place: Place, kind: Kind, connection: Connection): Tip[] {
  const isFirefox = place.browser === "firefox";
  if (isFirefox && kind === "switch" && connection === "bluetooth") {
    return [
      {
        id: "use-cable",
        title: "Connect it with a cable",
        text: "Over Bluetooth, Firefox can't read the sticks and D-pad of Switch controllers yet.",
      },
      quitSteam,
    ];
  }
  if (isFirefox && kind === "playstation" && connection === "bluetooth") {
    return [
      {
        id: "use-cable",
        title: "Connect it with a cable",
        text: "Over Bluetooth, a PlayStation 4 controller can show up in Firefox and still do nothing.",
      },
      quitSteam,
      restart(place),
    ];
  }
  if (kind === "8bitdo") {
    return [
      {
        id: "mode",
        title: "Set it to X mode",
        text: "Move the switch on the controller to X, then connect it again. Where the switch is differs between models.",
        link: {
          label: "8BitDo on Windows",
          url: "https://manual.8bitdo.com/pro2/pro2_bluetooth_windows.html",
        },
      },
      quitSteam,
      ...connect(place, kind, connection),
    ];
  }
  return [quitSteam, ...connect(place, kind, connection)];
}

/** Browsers in a Flatpak or Snap see no controllers until they are allowed to. There is no telling from inside. */
function sandboxes(place: Place): Tip[] {
  const { name, browser, version } = place;
  const flatpak = FLATPAKS[name];
  const snap = SNAPS[name];
  const tips: Tip[] = [];
  if (flatpak && (browser === "chromium" || version < FLATPAK_FIXED)) {
    tips.push({
      id: "flatpak",
      title: `If ${name} is a Flatpak, let it see controllers`,
      text:
        browser === "firefox"
          ? `Update Firefox to version ${FLATPAK_FIXED} or later. If you can't, run this in a terminal and restart it.`
          : `Run this in a terminal, then restart ${name}.`,
      command: `flatpak override --user --filesystem=/run/udev:ro ${flatpak}`,
    });
  }
  if (snap) {
    tips.push({
      id: "snap",
      title: `If ${name} is a Snap, let it see controllers`,
      text: `Run this in a terminal, then restart ${name}.`,
      command: `sudo snap connect ${snap}:joystick`,
    });
  }
  return tips;
}

const steamDeck: Tip = {
  id: "steam-deck",
  title: "On a Steam Deck, choose a gamepad layout",
  text: "In Steam, open the browser's controller settings and choose the layout Gamepad with Mouse Trackpad. In a mouse and keyboard layout, the browser never sees the buttons.",
};

const HANDHELDS: Tip[] = [
  {
    id: "ally",
    title: "ROG Ally",
    text: "Press the Command Center button and set Control Mode to Gamepad.",
    link: { label: "ASUS on control modes", url: "https://www.asus.com/us/support/faq/1050046/" },
  },
  {
    id: "legion",
    title: "Legion Go",
    text: "Turn the FPS switch off, and keep both controllers attached or both detached.",
  },
];

/** What to try, the likeliest first. */
export function helpFor(place: Place, kind: Kind, connection: Connection): Tip[] {
  if (!place.hasGamepads) {
    return [
      {
        id: "turned-off",
        title: `Controllers are turned off in this ${place.name}`,
        steps: [
          "Open a new tab and go to about:config.",
          "Search for dom.gamepad.enabled and set it to true.",
          "Come back here and reload the page.",
        ],
      },
    ];
  }
  const { system, browser } = place;
  if (kind === "handheld") {
    return system === "linux"
      ? [steamDeck, ...sandboxes(place)]
      : [...HANDHELDS, quitSteam, restart(place)];
  }
  switch (system) {
    case "mac":
      return browser === "firefox"
        ? firefoxOnMac(place, kind, connection)
        : chromiumOnMac(place, kind, connection);
    case "windows":
      return onWindows(place, kind, connection);
    case "linux":
      return [...sandboxes(place), quitSteam, ...connect(place, kind, connection)];
    default:
      return connect(place, kind, connection);
  }
}

/** The kinds worth asking about. Handhelds run Windows or Linux. */
export function kindsFor({ system }: Place): Kind[] {
  const kinds: Kind[] = ["xbox", "playstation", "switch", "8bitdo"];
  return system === "windows" || system === "linux"
    ? [...kinds, "handheld", "other"]
    : [...kinds, "other"];
}

/** Something to know about a controller that does work here, or null. */
export function noteFor(place: Place, pad: { id: string; mapping: string }): string | null {
  const { browser, system, name } = place;
  // These hide controllers from web pages, but not from pages of an extension, such as this one.
  if (/librewolf|mullvad|tor browser/i.test(name)) {
    return `${name} may hide controllers from websites, though it works on this page. If it does, you can set privacy.resistFingerprinting to false in about:config, which also makes you easier to recognize.`;
  }
  if (pad.mapping !== "standard") {
    return "Your browser doesn't know this controller's layout, so buttons may be mixed up. If they are, try another mode on the controller, or another way to connect it.";
  }
  if (browser === "firefox" && system === "windows" && /^057e/i.test(pad.id)) {
    return "If the sticks do nothing, connect the controller with a cable.";
  }
  if (browser === "firefox" && system === "linux" && /^045e/i.test(pad.id)) {
    return "If the right stick or the triggers act strangely, connect the controller with a cable.";
  }
  return null;
}
