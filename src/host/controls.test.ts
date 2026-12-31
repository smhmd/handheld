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
  skip: null,
  remote: "main",
  watchable: true,
  page: "",
  time: 0,
  duration: 60,
  running: true,
  speed: 1,
  floating: null,
};

function situation(change: Partial<Situation> = {}): Situation {
  return {
    place: "page",
    focus: link,
    inFrame: false,
    player: null,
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
      cursor: bar({ place: "cursor" }),
      "page about the video": bar({ place: "video", player: film, isVideoPage: true }),
      "video in a page": bar({ place: "video", player: { ...film, paused: true } }),
      "full screen": bar({ place: "fullscreen", player: { ...film, skip: "Skip intro" } }),
      "site's buttons": bar({ place: "video-buttons", player: film }),
    }).toEqual({
      page: "a Open, y Search, view Next section, menu Menu",
      card: "a Open, x More options, y Search, view Next section, menu Menu",
      inside: "a Open, b Back, y Search, view Next section, menu Menu",
      dialog: "a Open, b Close, y Search, view Next section, menu Menu",
      "page with a video": "a Open, y Search, view Full screen, menu Menu",
      cursor: "a Click, b+r3 Cursor off, x Right click",
      "page about the video": "a Pause, b Back, x Captions, view Full screen",
      "video in a page": "a Play, b Leave video, x Captions, view Full screen",
      "full screen": "a Pause, b+view Exit full screen, x Skip intro",
      "site's buttons": "a Select, b Back to video, view Full screen",
    });
  });

  test("a remapped button keeps its meaning in a video", () => {
    const taps = { ...DEFAULT_TAPS, a: "back", b: "activate" } as const;
    expect(bar({ place: "video", player: film }, { ...settings, taps })).toBe(
      "a Leave video, b Pause, x Captions, view Full screen",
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

  test("the bumpers are always the browser's, and the right stick is the film's in full screen", () => {
    expect(lines({ place: "video", player: film })).toMatchObject({
      lb: ["Previous tab", undefined],
      r3: ["Cursor", undefined],
    });
    const full = lines({ place: "fullscreen", player: film });
    expect(full).toMatchObject({ lb: ["Previous tab", undefined], r3: ["Mute", undefined] });
    // Nothing there to go to the top of.
    expect(full["l3"]).toBeUndefined();
  });
});
