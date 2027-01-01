import { type Direction } from "../pad/buttons.ts";
import { type LogEntryInput, type LogStatus } from "./log.ts";
import { type Settings } from "./settings.ts";

/** What the ring is on, enough to word the prompts. */
export interface FocusInfo {
  kind:
    | "link"
    | "button"
    | "text"
    | "text-block"
    | "group"
    | "toggle"
    | "select"
    | "slider"
    | "player"
    | "frame";
  label: string;
  /** Focus is on a whole card that has smaller controls to look at. */
  more: boolean;
  /** Focus is among those smaller controls. */
  inside: boolean;
  /** Something is open on the page, such as a dialog, that going back closes. */
  closes: boolean;
}

export interface TextState {
  value: string;
  caret: number;
  label: string;
  multiline: boolean;
  secret: boolean;
  layout: "text" | "number";
}

export interface PlayerState {
  paused: boolean;
  volume: number;
  muted: boolean;
  fullscreen: boolean;
  /** The label of a "Skip intro" style button on screen now. */
  skip: string | null;
  /**
   * Whether the remote should open by itself. "asked": the user moved to this video or pressed play on it. "main":
   * the page is showing one large video, which is worth offering once per page.
   */
  remote: "asked" | "main" | null;
  /** The page has a video that it is about, or that was asked for, on screen or not. */
  watchable: boolean;
  page: string;
  /** In seconds, as of when this was read. */
  time: number;
  /** Null while unknown, and "live" for a stream without an end. */
  duration: number | "live" | null;
  /** Whether time is passing: not while paused, nor while waiting for data. */
  running: boolean;
  speed: number;
  /** Whether it is in a window of its own. Null where the browser cannot do that. */
  floating: boolean | null;
}

export type TextOp =
  | { type: "insert"; text: string }
  | { type: "backspace" }
  | { type: "caret"; by: -1 | 1 }
  | { type: "submit" }
  | { type: "blur" };

export type PlayerOp =
  | { type: "toggle" }
  /** Play, with sound. Feeds start videos muted. */
  | { type: "start" }
  | { type: "focus" }
  | { type: "seek"; by: number }
  /** Full screen from wherever focus is, which "leave" goes back to. */
  | { type: "watch" }
  | { type: "leave" }
  | { type: "speed"; by: -1 | 1 }
  | { type: "float" }
  | { type: "volume"; by: number }
  | { type: "fullscreen" }
  | { type: "captions" }
  | { type: "skip" }
  | { type: "controls" };

export type AgentCommand =
  | { type: "wake" }
  | { type: "sleep" }
  /** `aside`: the other direction, for a stick held between two. */
  | { type: "move"; dir: Direction; aside?: Direction }
  /** Focus arrives from the parent frame, or by cursor when `at` is set. */
  | { type: "enter"; dir: Direction }
  | { type: "leave" }
  | { type: "activate" }
  /** Into a card's small controls, or back out. */
  | { type: "look-inside" }
  | { type: "background" }
  | { type: "top" }
  | { type: "back" }
  | { type: "next-region" }
  | { type: "site-search" }
  /** `land`: when scrolling stops, focus what was scrolled to. */
  | { type: "scroll"; x: number; y: number; land: boolean }
  | { type: "adjust"; dir: Direction }
  | { type: "choose"; index: number }
  | { type: "text"; op: TextOp }
  /** Keep the edited field clear of a keyboard covering the bottom of the screen. */
  | { type: "make-room"; bottom: number }
  | { type: "player"; op: PlayerOp }
  | { type: "pointer"; phase: "move" | "down" | "up" | "context"; x: number; y: number }
  | { type: "focus-at"; x: number; y: number };

export type AgentOutcome =
  | { type: "done" }
  /** Nothing happened, so the host may try something else. */
  | { type: "none" }
  | { type: "moved" }
  | { type: "scrolled" }
  | { type: "edge" }
  | { type: "enter"; frameId: number; x?: number; y?: number }
  | { type: "edit"; text: TextState }
  | { type: "choose"; label: string; options: string[]; selected: number }
  | { type: "adjust" }
  | { type: "player" }
  | { type: "open-tab"; url: string }
  /** Cursor moved: how close the nearest target is, for magnetism. */
  | { type: "pointed"; over: boolean; pull: { x: number; y: number } | null };

export interface AgentReply {
  outcome: AgentOutcome;
  focus: FocusInfo | null;
  player: PlayerState | null;
  /** The middle of the focused control on screen, for the cursor. */
  at: { x: number; y: number } | null;
}

export type AgentEvent =
  | { type: "native-pad" }
  /** Mouse, touch or keyboard was used in this frame. */
  | { type: "other-input" }
  | { type: "player"; player: PlayerState | null }
  | { type: "focus"; focus: FocusInfo | null };

export interface LibraryItem {
  kind: "tab" | "bookmark" | "top";
  title: string;
  url: string;
  tabId?: number;
  active?: boolean;
}

export interface Library {
  tabs: LibraryItem[];
  bookmarks: LibraryItem[];
  top: LibraryItem[];
}

export type TabAction =
  | { type: "previous" }
  | { type: "next" }
  /** `isHeld`: by holding a button, which may go on to close the next tab. */
  | { type: "close"; tabId?: number; isHeld?: boolean }
  | { type: "reopen" }
  /** Back through the tab's history, for pages that cannot do it themselves. */
  | { type: "go-back" }
  | { type: "new" }
  | { type: "activate"; tabId: number }
  | { type: "open"; url: string; background?: boolean }
  | { type: "search"; query: string; background?: boolean }
  /** Close this tab if another one opened it. Answers whether it did. */
  | { type: "return-to-opener" }
  /** Went through the history. `isNew`: the page was opened afresh, so nothing lies ahead of it. */
  | { type: "went"; by: -1 | 1; isNew: boolean }
  /** Answers whether a page the pad went back from is still ahead. */
  | { type: "has-ahead" }
  | { type: "zoom"; by: -1 | 0 | 1 }
  | { type: "toggle-bookmark" }
  | { type: "toggle-window-fullscreen" }
  | { type: "settings" }
  /** The first-run page again. */
  | { type: "welcome" };

/** How the controller was being used on the page before. */
export interface PadSession {
  awake: boolean;
  padId: string;
  /** Held until a tab closed, a moment ago. Still holding closes this one as well. */
  isClosing: boolean;
  hasCursor: boolean;
}

/** The page the controller is for. */
export interface Front {
  tabId: number;
  /** Extensions cannot run there. */
  isRestricted: boolean;
}

/** The line between a page and whoever reads the controller. */
export const PORT = "pad";

/** Everything a page sends to the service worker, with its answer. */
export interface Requests {
  /** Makes sure that somebody reads the controller. */
  reader: { request: object; reply: boolean };
  hello: { request: object; reply: PadSession };
  /** The cursor was turned on or off. It stays on from tab to tab and page to page. */
  cursor: { request: { on: boolean }; reply: void };
  awake: { request: { awake: boolean; padId: string }; reply: void };
  "announce-frame": { request: { nonce: string }; reply: void };
  "resolve-frame": { request: { nonce: string }; reply: number | null };
  "frame-command": {
    request: { frameId: number; command: AgentCommand };
    reply: AgentReply | null;
  };
  "frame-event": { request: { event: AgentEvent }; reply: void };
  tab: { request: { action: TabAction }; reply: string | boolean | null };
  library: { request: object; reply: Library };
  find: { request: { query: string }; reply: LibraryItem[] };
  "load-overlays": { request: object; reply: void };
  "window-focused": { request: object; reply: boolean };
  "log-status": { request: object; reply: LogStatus };
  "log-start": { request: object; reply: LogStatus };
  "log-stop": { request: object; reply: { status: LogStatus; text: string } };
  "log-copy": { request: object; reply: { text: string } };
  "log-push": { request: { entry: LogEntryInput }; reply: void };
}

export type RequestType = keyof Requests;
export type Request = {
  [T in RequestType]: { to: "worker"; type: T } & Requests[T]["request"];
}[RequestType];

/** What the service worker sends to a frame. */
export type Push =
  | { to: "frame"; type: "command"; command: AgentCommand }
  | { to: "frame"; type: "event"; frameId: number; event: AgentEvent };

export interface OffscreenPush {
  to: "offscreen";
  front: Front | null;
  /** Storage cannot be read there. */
  settings: Settings;
}

export type OffscreenReport =
  | { to: "worker"; type: "rescue-action"; action: TabAction }
  | { to: "worker"; type: "reader-started" };

/** Resolves to null when the worker is gone, which happens after the extension is reloaded. */
export async function ask<T extends RequestType>(
  type: T,
  request: Requests[T]["request"],
): Promise<Requests[T]["reply"] | null> {
  try {
    return await chrome.runtime.sendMessage<unknown, Requests[T]["reply"]>({
      to: "worker",
      type,
      ...request,
    });
  } catch {
    return null;
  }
}
