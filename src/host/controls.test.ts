import { describe, expect, test } from "vite-plus/test";

import { DEFAULT_HOLDS, DEFAULT_TAPS } from "../shared/actions.ts";
import { type FocusInfo, type PlayerState } from "../shared/messages.ts";
import { controls, prompts, type Situation } from "./controls.ts";

const settings = { taps: DEFAULT_TAPS, holds: DEFAULT_HOLDS };

const link: FocusInfo = { kind: "link", label: "", more: false, inside: false, closes: false };

const film: PlayerState = {
  paused: false,
  volume: 1,
  muted: false,
  fullscreen: false,
  hasButtons: true,
  remote: "main",
  watchable: true,
  page: "",
  duration: 60,
  speed: 1,
  floating: null,
};

function situation(change: Partial<Situation> = {}): Situation {
  return {
    place: "page",
    focus: link,
    inFrame: false,
    player: null,
    canSearch: true,
    isVideoPage: false,
    ...change,
  };
}

const bar = (change: Partial<Situation>, own = settings): string =>
  prompts(situation(change), own)
    .map(({ glyphs, label }) => `${glyphs.join("+")} ${label}`)
    .join(", ");

describe("the bar", () => {
  test("says what each button does in each place, always in the same order", () => {
    expect({
      page: bar({}),
      card: bar({ focus: { ...link, more: true } }),
      inside: bar({ focus: { ...link, inside: true } }),
      dialog: bar({ focus: { ...link, closes: true } }),
      "page with a video": bar({ player: film }),
      "page without a search field": bar({ canSearch: false }),
      "row of buttons": bar({ focus: { ...link, kind: "group", more: true } }),
      "text with links": bar({ focus: { ...link, kind: "text-block", more: true } }),
      "on a video": bar({ focus: { ...link, kind: "player" }, player: { ...film, paused: true } }),
      frame: bar({ focus: { ...link, kind: "frame", more: true } }),
      cursor: bar({ place: "cursor" }),
      "page about the video": bar({ place: "video", player: film, isVideoPage: true }),
      "video in a page": bar({ place: "video", player: { ...film, paused: true } }),
      "full screen": bar({ place: "fullscreen", player: film }),
      "video without buttons": bar({ place: "video", player: { ...film, hasButtons: false } }),
      "site's buttons": bar({ place: "video-buttons", player: film }),
    }).toEqual({
      page: "a Open, y Search, view Next section, menu Menu",
      card: "a Open, x Peek, y Search, view Next section, menu Menu",
      inside: "a Open, b Back, y Search, view Next section, menu Menu",
      dialog: "a Open, b Close, y Search, view Next section, menu Menu",
      "page with a video": "a Open, y Search, view Next section, menu Menu",
      "page without a search field": "a Open, view Next section, menu Menu",
      "row of buttons": "x Peek, y Search, view Next section, menu Menu",
      "text with links": "x Peek, y Search, view Next section, menu Menu",
      "on a video": "a Play, x Peek, y Search, view Full screen, menu Menu",
      frame: "x Peek, y Search, view Next section, menu Menu",
      cursor: "a Click, b+r3 Cursor off, x Right click",
      "page about the video": "a Pause, b Back, x Peek, view Full screen",
      "video in a page": "a Play, b Leave video, x Peek, view Full screen",
      "full screen": "a Pause, b+view Exit full screen, x Peek",
      "video without buttons": "a Pause, b Leave video, view Full screen",
      "site's buttons": "a Select, b Back to video, view Full screen",
    });
  });

  test("a remapped button keeps its meaning in a video", () => {
    const taps = { ...DEFAULT_TAPS, a: "back", b: "activate" } as const;
    expect(bar({ place: "video", player: film }, { ...settings, taps })).toBe(
      "a Leave video, b Pause, x Peek, view Full screen",
    );
  });
});

describe("the Controls list", () => {
  const lines = (change: Partial<Situation>) =>
    Object.fromEntries(
      controls(situation(change), settings)
        .flat()
        .map(({ glyphs, tap, hold }) => [glyphs.join("+"), [tap?.label, hold?.label]]),
    );

  test("has every button, with what holding it does", () => {
    const page = lines({});
    expect(page["y"]).toEqual(["Search", "Tabs and bookmarks"]);
    expect(page["b"]).toEqual(["Back", "Close tab"]);
    expect(page["r3"]).toEqual(["Cursor", undefined]);
    expect(page["lb"]).toEqual(["Previous tab", undefined]);
  });

  test("a button has one job, and where that makes no sense it has none", () => {
    const kinds: FocusInfo["kind"][] = ["link", "button", "text", "group", "text-block", "frame"];
    const said = new Map<string, Set<string | undefined>>();
    for (const place of ["page", "video", "fullscreen", "video-buttons", "cursor"] as const) {
      for (const kind of kinds) {
        for (const isSo of [true, false]) {
          const all = lines({
            place,
            focus: { ...link, kind, more: isSo, inside: !isSo },
            canSearch: isSo,
            player: { ...film, hasButtons: isSo, muted: isSo, watchable: isSo },
          });
          for (const button of ["x", "y", "r3", "l3", "lb", "rb", "b", "view", "menu"]) {
            const [tap, hold] = all[button] ?? [];
            for (const [how, label] of [
              ["tap", tap],
              ["hold", hold],
            ] as const) {
              const key = `${how} ${button}`;
              said.set(key, (said.get(key) ?? new Set()).add(label));
            }
          }
        }
      }
    }
    const job = (key: string) => [...(said.get(key) ?? [])].filter((label) => label !== undefined);
    // With the cursor there is nothing to peek into, and it is a mouse.
    expect(job("tap x")).toEqual(["Peek", "Right click"]);
    expect(job("tap y")).toEqual(["Search"]);
    expect(job("hold y")).toEqual(["Tabs and bookmarks"]);
    expect(job("hold x")).toEqual(["Open in new tab"]);
    expect(job("hold b")).toEqual(["Close tab"]);
    expect(job("tap r3")).toEqual(["Cursor", "Cursor off"]);
    expect(job("tap l3")).toEqual(["Back to top"]);
    expect(job("tap menu")).toEqual(["Menu"]);
    expect(job("tap lb")).toEqual(["Previous tab"]);
    // On a page it goes on, and in a video it fills the screen.
    expect(job("tap view")).toEqual(["Next section", "Full screen", "Exit full screen"]);
  });

  test("in full screen, what acts on the page does nothing", () => {
    const full = lines({ place: "fullscreen", player: film });
    expect(full["r3"]).toBeUndefined();
    expect(full["l3"]).toBeUndefined();
  });
});
