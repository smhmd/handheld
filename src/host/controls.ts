import { type Button } from "../pad/buttons.ts";
import { type GlyphName } from "../pad/glyphs.ts";
import { ACTIONS, type ActionId, type BindableButton } from "../shared/actions.ts";
import { type FocusInfo, type PlayerState } from "../shared/messages.ts";
import { type Settings } from "../shared/settings.ts";

/**
 * What every button does, and what to call it, from where the user is and the settings. The bar, the
 * Controls list and the layers all follow this, so they cannot disagree.
 */

/** Where the pad is. A video on a page is "video" until it fills the screen. */
export type Place = "page" | "cursor" | "video" | "fullscreen" | "video-buttons";

export interface Situation {
  place: Place;
  focus: FocusInfo | null;
  /** Focus is in a frame inside the page. */
  inFrame: boolean;
  player: PlayerState | null;
  /** The page is about the video, so B leaves the page and not only the video. */
  isVideoPage: boolean;
}

/** What a press comes to. Actions work anywhere, and the rest only where they are offered. */
export type Deed =
  | Exclude<ActionId, "none">
  | "watch"
  | "hand-over"
  // In a video
  | "play"
  | "skip"
  | "captions"
  | "fill-screen"
  | "exit-fullscreen"
  | "jump-back"
  | "jump-ahead"
  | "mute"
  | "leave-video"
  // On its site's own buttons
  | "press"
  | "leave-buttons"
  // With the cursor
  | "click"
  | "right-click"
  | "leave-cursor";

export interface Meaning {
  /** Null for what can only be done with a stick, a trigger or the D-pad. */
  deed: Deed | null;
  label: string;
  /** Whether the bar has to say it. The Controls list says everything. */
  isShown: boolean;
}

export interface Control {
  glyphs: GlyphName[];
  tap: Meaning | null;
  hold: Meaning | null;
}

export interface Prompt {
  glyphs: GlyphName[];
  label: string;
}

/** Always in this order, so that a prompt is found by its place. */
const ORDER: readonly BindableButton[] = [
  "a",
  "b",
  "x",
  "y",
  "view",
  "menu",
  "lb",
  "rb",
  "l3",
  "r3",
];

/** How many of them the bar usually has. */
const ON_BAR = 6;

const VERBS: Record<FocusInfo["kind"], string> = {
  link: "Open",
  button: "Select",
  text: "Type",
  "text-block": "Look inside",
  group: "Open",
  toggle: "Toggle",
  select: "Choose",
  slider: "Adjust",
  player: "Play",
  frame: "Enter",
};

function shown(deed: Deed, label: string): Meaning {
  return { deed, label, isShown: true };
}

function quiet(deed: Deed | null, label: string): Meaning {
  return { deed, label, isShown: false };
}

type Meanings = Partial<Record<ActionId, Meaning | null>>;

function onPage({ focus, inFrame, player }: Situation): Meanings {
  const isInside = focus?.inside === true;
  const back = isInside || inFrame ? "Step out" : focus?.closes ? "Close" : null;
  return {
    ...(focus ? { activate: shown("activate", VERBS[focus.kind]) } : {}),
    ...(back ? { back: shown("back", back) } : {}),
    "look-inside": focus?.more
      ? shown("look-inside", "Look inside")
      : quiet("look-inside", isInside ? "Step out" : "More"),
    "site-search": shown("site-search", ACTIONS["site-search"]),
    "next-region": player?.watchable
      ? shown("watch", "Full screen")
      : shown("next-region", ACTIONS["next-region"]),
    menu: shown("menu", ACTIONS.menu),
  };
}

function inVideo({ player, isVideoPage }: Situation): Meanings {
  return {
    activate: shown("play", player?.paused ? "Play" : "Pause"),
    back: shown("leave-video", isVideoPage ? "Back" : "Page"),
    "look-inside": player?.skip ? shown("skip", player.skip) : shown("captions", "Captions"),
    "next-region": shown("fill-screen", "Full screen"),
  };
}

function inFullscreen(situation: Situation): Meanings {
  const exit = shown("exit-fullscreen", "Exit full screen");
  return {
    ...inVideo(situation),
    back: exit,
    "next-region": exit,
    // There is no page in sight for these to act on.
    "previous-tab": quiet("jump-back", "Back 30 s"),
    "next-tab": quiet("jump-ahead", "Ahead 30 s"),
    cursor: quiet("mute", situation.player?.muted ? "Unmute" : "Mute"),
    top: null,
  };
}

function onVideoButtons(situation: Situation): Meanings {
  const isFull = situation.player?.fullscreen === true;
  const video = isFull ? inFullscreen(situation) : inVideo(situation);
  return {
    activate: shown("press", ACTIONS.activate),
    back: shown("leave-buttons", "Done"),
    "look-inside": null,
    "next-region": video["next-region"] ?? null,
    cursor: null,
    top: null,
    ...(isFull ? { "previous-tab": null, "next-tab": null } : {}),
  };
}

function withCursor(): Meanings {
  const done = shown("leave-cursor", "Done");
  return {
    activate: shown("click", "Click"),
    back: done,
    "look-inside": shown("right-click", "Right click"),
    cursor: done,
  };
}

const PLACES: Record<Place, (situation: Situation) => Meanings> = {
  page: onPage,
  cursor: withCursor,
  video: inVideo,
  fullscreen: inFullscreen,
  "video-buttons": onVideoButtons,
};

/** Null: it does nothing here. */
export function meaningOf(action: ActionId, situation: Situation): Meaning | null {
  if (action === "none") {
    return null;
  }
  const own = PLACES[situation.place](situation)[action];
  if (own !== undefined) {
    return own;
  }
  // What a place does not change still works there, without taking up room on its bar.
  const { deed = action, label = ACTIONS[action] } = onPage(situation)[action] ?? {};
  return quiet(deed, label);
}

const only = (label: string): Meaning => quiet(null, label);

/** The sticks, triggers and D-pad, which keep their jobs. */
function directions(place: Place): Control[] {
  const says = (label: string, ...glyphs: GlyphName[]): Control => ({
    glyphs,
    tap: only(label),
    hold: null,
  });
  switch (place) {
    case "cursor":
      return [
        says("Move the cursor", "ls"),
        says("Move between items", "dpad"),
        says("Scroll", "rs", "lt", "rt"),
      ];
    case "video":
      return [
        says("Seek, hold for faster", "left", "right"),
        says("The site's buttons", "up"),
        says("On to the page", "down"),
        says("Scroll", "rs", "lt", "rt"),
      ];
    case "fullscreen":
      return [
        says("Seek, hold for faster", "left", "right"),
        says("The site's buttons", "up", "down"),
        says("Rewind and forward", "lt", "rt"),
        says("Volume", "rs"),
      ];
    default:
      return [says("Move", "dpad", "ls"), says("Scroll", "rs", "lt", "rt")];
  }
}

type Bound = Pick<Settings, "taps" | "holds">;

export function controlOf(
  button: BindableButton,
  situation: Situation,
  { taps, holds }: Bound,
): Control {
  return {
    glyphs: [button],
    tap: meaningOf(taps[button], situation),
    hold: meaningOf(holds[button], situation),
  };
}

/** Everything the pad does here, for the Controls list: the bar's buttons, and the rest. */
export function controls(situation: Situation, settings: Bound): Control[][] {
  const all = ORDER.map((button) => controlOf(button, situation, settings));
  const both: Control = {
    glyphs: ["view", "menu"],
    tap: null,
    hold: quiet("hand-over", "Give controller to page"),
  };
  return [
    [...all.slice(0, ON_BAR), both],
    [...all.slice(ON_BAR), ...directions(situation.place)],
  ].map((group) => group.filter(({ tap, hold }) => tap !== null || hold !== null));
}

/** What the bar says. Buttons that do the same thing share a prompt. */
export function prompts(situation: Situation, settings: Bound): Prompt[] {
  const byDeed = new Map<Deed | null, Prompt>();
  for (const button of ORDER) {
    const { tap } = controlOf(button, situation, settings);
    if (!tap?.isShown) {
      continue;
    }
    const same = byDeed.get(tap.deed);
    if (same) {
      same.glyphs.push(button);
    } else {
      byDeed.set(tap.deed, { glyphs: [button], label: tap.label });
    }
  }
  return [...byDeed.values()];
}

/** What to call where the user is. */
export function placeName({ place, focus }: Situation): string {
  switch (place) {
    case "cursor":
      return "With the cursor";
    case "video":
      return "In a video";
    case "fullscreen":
      return "In full screen";
    case "video-buttons":
      return "On the video's buttons";
    default:
      return focus?.inside ? "Inside an item" : "On this page";
  }
}

/** Buttons that only show where focus is when the pad is picked up. The rest are plain to see. */
export const WAKING: ReadonlySet<Button> = new Set(["a", "b", "x", "y", "view"]);
