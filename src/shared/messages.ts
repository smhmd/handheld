import { type Direction } from "../pad/buttons.ts";

/** What the ring is on, enough to word the prompts. */
export interface FocusInfo {
  kind:
    | "link"
    | "button"
    | "text"
    | "text-block"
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
  page: string;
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
  | { type: "volume"; by: number }
  | { type: "fullscreen" }
  | { type: "captions" }
  | { type: "skip" }
  | { type: "controls" };

export type AgentCommand =
  | { type: "wake" }
  | { type: "sleep" }
  | { type: "move"; dir: Direction }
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
  kind: "tab" | "bookmark" | "history" | "top";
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
  | { type: "close"; tabId?: number }
  | { type: "reopen" }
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
  | { type: "settings" };

/** Everything a page sends to the service worker, with its answer. */
export interface Requests {
  hello: { request: object; reply: { awake: boolean; padId: string } };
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
  "voice-start": { request: { lang: string }; reply: void };
  "voice-stop": { request: object; reply: void };
  "window-focused": { request: object; reply: boolean };
}

export type RequestType = keyof Requests;
export type Request = {
  [T in RequestType]: { to: "worker"; type: T } & Requests[T]["request"];
}[RequestType];

export type VoiceEvent =
  | { type: "listening" }
  | { type: "text"; text: string; final: boolean }
  | { type: "ended" }
  | { type: "failed"; reason: "permission" | "network" | "silence" | "unavailable" };

/** What the service worker sends to a frame. */
export type Push =
  | { to: "frame"; type: "command"; command: AgentCommand }
  | { to: "frame"; type: "event"; frameId: number; event: AgentEvent }
  | { to: "frame"; type: "voice"; event: VoiceEvent };

export type OffscreenPush =
  | { to: "offscreen"; type: "voice-start"; lang: string }
  | { to: "offscreen"; type: "voice-stop" }
  | { to: "offscreen"; type: "rescue"; on: boolean };

export type OffscreenReport =
  | { to: "worker"; type: "voice-event"; event: VoiceEvent }
  | { to: "worker"; type: "rescue-action"; action: TabAction };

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
