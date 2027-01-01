import { area, contains, intersection, toRect, type Rect } from "../shared/geometry.ts";
import { type PlayerOp, type PlayerState } from "../shared/messages.ts";
import { seeksWithKeys } from "../shared/sites.ts";
import {
  ancestors,
  closest,
  containsDeep,
  isVisible,
  nameOf,
  postAround,
  queryAll,
  viewport,
} from "./dom.ts";
import { fill, fullElement, leaveFull } from "./fill.ts";
import { click } from "./pointer.ts";
import { pressKey } from "./text.ts";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const MIN_WIDTH = 220;
const MIN_HEIGHT = 120;
const CONTROL = "button, [role=button], [role=menuitemcheckbox], a[href]";
const FULLSCREEN = /full[\s_-]?screen|vollbild|plein écran|pantalla completa|ملء الشاشة/i;
const CAPTIONS = /caption|subtitle|\bcc\b|untertitel|sous-titres|subtítulos|ترجمة/i;
const PLAY = /^(play|watch)\b|^▶|abspielen|^lire\b|lecture|reproducir|تشغيل/i;

export interface Player {
  video: HTMLVideoElement;
  /** The video together with the site's own controls. */
  container: Element;
  rect: Rect;
  /** Plays over and over without a sound, as moving pictures do. */
  isLoop: boolean;
}

/** What sites call the buttons around a video that is there to be watched. */
const PLAYBACK = /\b(play|pause|playback|mute|unmute|volume)\b|full[\s_-]?screen/i;

/**
 * Whether a silent loop is decoration. In a post it is what the post is about, and one that the site
 * gives buttons to is there to be watched.
 */
function isBackdrop(video: HTMLVideoElement, container: Element): boolean {
  return (
    postAround(video) === null &&
    !queryAll(CONTROL).some(
      (control) => containsDeep(container, control) && PLAYBACK.test(nameOf(control)),
    )
  );
}

/** Climbs while the parent is still about the size of the video, which takes in overlaid controls. */
function containerOf(video: HTMLVideoElement): Element {
  const videoBox = toRect(video.getBoundingClientRect());
  const size = area(videoBox);
  let container: Element = video;
  for (const parent of ancestors(video)) {
    const rect = toRect(parent.getBoundingClientRect());
    if (
      // Behind it the page is laid out as if the video were not there, so sizes mean nothing.
      container === fullElement() ||
      parent === document.body ||
      parent === document.documentElement ||
      postAround(parent) === parent ||
      parent.matches("a[href], [role=link]")
    ) {
      break;
    }
    // Wrappers without a box of their own, such as slots, say nothing about size. Nor can one stand
    // for the player, which then would have no size either.
    if (area(rect) === 0) {
      continue;
    }
    if (area(rect) > size * 1.35 || videoBox.top - rect.top > 24) {
      break;
    }
    container = parent;
  }
  return container;
}

export function findPlayers(): Player[] {
  const players: Player[] = [];
  for (const video of queryAll("video")) {
    if (!(video instanceof HTMLVideoElement) || !isVisible(video)) {
      continue;
    }
    const box = toRect(video.getBoundingClientRect());
    if (box.right - box.left < MIN_WIDTH || box.bottom - box.top < MIN_HEIGHT) {
      continue;
    }
    // A preview playing inside a link belongs to that link.
    if (!video.controls && closest(video, "a[href]")) {
      continue;
    }
    const container = containerOf(video);
    const isLoop = video.muted && video.loop && !video.controls;
    if (isLoop && isBackdrop(video, container)) {
      continue;
    }
    players.push({ video, container, rect: toRect(container.getBoundingClientRect()), isLoop });
  }
  return players;
}

function visibleArea(rect: Rect): number {
  const shown = intersection(rect, viewport());
  return contains(viewport(), shown) ? area(shown) : 0;
}

/** Whether watching is what this page is for: one large video is playing. */
/** Whether a video is large, alone and in no post, so most likely what the page is for. */
export function isFeature(player: Player, count: number): boolean {
  const share = visibleArea(player.rect) / (innerWidth * innerHeight);
  return count === 1 && share > 0.35 && !player.isLoop && postAround(player.container) === null;
}

export function isMainEvent(player: Player, count: number): boolean {
  const share = visibleArea(player.rect) / (innerWidth * innerHeight);
  const { paused, muted } = player.video;
  // Feeds start videos muted as they pass. A lone, larger one was only muted by autoplay rules, or
  // is waiting to be started.
  return paused || muted ? isFeature(player, count) : share > 0.25;
}

/** The player the user most likely means: fullscreen, else playing, else the largest on screen. */
export function mainPlayer(players = findPlayers()): Player | null {
  const full = fullElement();
  const score = (player: Player): number =>
    visibleArea(player.rect) *
    (full && containsDeep(full, player.video) ? 100 : 1) *
    (player.video.paused ? 1 : 4);
  const best = players.toSorted((a, b) => score(b) - score(a))[0];
  return best && score(best) > 0 ? best : null;
}

export function isFullscreen(player: Player): boolean {
  const full = fullElement();
  return full !== null && containsDeep(full, player.video);
}

function findControl(player: Player, pattern: RegExp): Element | undefined {
  const scope = fullElement() ?? player.container;
  return queryAll(CONTROL).find(
    (control) =>
      (containsDeep(player.container, control) || containsDeep(scope, control)) &&
      control.checkVisibility() &&
      pattern.test(
        [
          nameOf(control),
          control.getAttribute("title"),
          control.getAttribute("data-testid"),
          control.getAttribute("data-a-target"),
          control.getAttribute("class"),
        ].join(" "),
      ),
  );
}

function durationOf({ duration }: HTMLVideoElement): PlayerState["duration"] {
  if (Number.isNaN(duration)) {
    return null;
  }
  // Not a number that survives being sent to another frame.
  return duration === Infinity ? "live" : duration;
}

function isFloating(video: HTMLVideoElement): boolean | null {
  // Not every browser has it.
  const canFloat = "pictureInPictureEnabled" in document && document.pictureInPictureEnabled;
  return canFloat && !video.disablePictureInPicture
    ? document.pictureInPictureElement === video
    : null;
}

export function readPlayer(
  player: Player,
  remote: PlayerState["remote"],
  watchable: boolean,
): PlayerState {
  const { video } = player;
  return {
    paused: video.paused,
    volume: video.volume,
    muted: video.muted,
    fullscreen: isFullscreen(player),
    hasButtons: queryAll(CONTROL).some((control) => containsDeep(player.container, control)),
    remote,
    watchable,
    duration: durationOf(video),
    speed: video.playbackRate,
    floating: isFloating(video),
    // Links within a page change only the part after the #.
    page: location.origin + location.pathname + location.search,
  };
}

function changeSpeed(video: HTMLVideoElement, by: -1 | 1): void {
  const at = SPEEDS.findIndex((speed) => speed >= video.playbackRate);
  video.playbackRate = SPEEDS[(at === -1 ? SPEEDS.length : at) + by] ?? video.playbackRate;
}

async function toggleFloating(video: HTMLVideoElement): Promise<void> {
  if (document.pictureInPictureElement === video) {
    await document.exitPictureInPicture();
  } else if (isFloating(video) === false) {
    await video.requestPictureInPicture();
  }
}

function clickMiddle(element: Element): void {
  const rect = element.getBoundingClientRect();
  click(element, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
}

/** How many seconds the site goes for one press of an arrow on the keyboard. 0 if it does not. */
const steps = new WeakMap<HTMLVideoElement, number>();

/** Presses the arrow that goes that way. Answers how many seconds that came to. */
async function pressArrow(video: HTMLVideoElement, by: number): Promise<number> {
  const from = video.currentTime;
  const isTaken = !pressKey(video, by < 0 ? "ArrowLeft" : "ArrowRight", by < 0 ? 37 : 39);
  if (isTaken && video.currentTime === from) {
    // Some players get to it a moment later.
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  }
  return (video.currentTime - from) * Math.sign(by);
}

/**
 * Goes back or forth as the site does it by keyboard, which it then shows in its own way, and as
 * often as it takes to get that far. Where that does nothing, the time is set instead.
 */
async function skip(video: HTMLVideoElement, by: number): Promise<void> {
  if (seeksWithKeys(location.hostname)) {
    seek(video, by);
    return;
  }
  const wanted = Math.abs(by);
  let left = wanted;
  let step = steps.get(video) ?? wanted;
  while (step > 0 && left >= step / 2) {
    step = await pressArrow(video, by);
    if (step < 1) {
      break;
    }
    steps.set(video, step);
    left -= step;
  }
  if (left < wanted) {
    return;
  }
  const from = video.currentTime;
  seek(video, by);
  if (step < 1 && Math.abs(video.currentTime - from) >= 1) {
    // There was somewhere to go, so here the key does nothing, or something else.
    steps.set(video, 0);
  }
}

function seek(video: HTMLVideoElement, by: number): void {
  if (seeksWithKeys(location.hostname)) {
    pressKey(video, by < 0 ? "ArrowLeft" : "ArrowRight", by < 0 ? 37 : 39);
    return;
  }
  const { seekable } = video;
  const start = seekable.length > 0 ? seekable.start(0) : 0;
  const end = seekable.length > 0 ? seekable.end(seekable.length - 1) : video.duration;
  if (Number.isFinite(end)) {
    video.currentTime = Math.min(end, Math.max(start, video.currentTime + by));
  }
}

function toggleCaptions(player: Player): void {
  // The site's button keeps its own state right, so the tracks are only a fallback.
  const button = findControl(player, CAPTIONS);
  if (button) {
    clickMiddle(button);
    return;
  }
  const tracks = [...player.video.textTracks].filter(({ kind }) => kind !== "metadata");
  const showing = tracks.some(({ mode }) => mode === "showing");
  for (const [index, track] of tracks.entries()) {
    track.mode = !showing && index === 0 ? "showing" : "disabled";
  }
}

async function toggleFullscreen(player: Player): Promise<void> {
  if (fullElement()) {
    await leaveFull();
    return;
  }
  const button = findControl(player, FULLSCREEN);
  if (button) {
    clickMiddle(button);
    // Some buttons only open a theatre view, or ignore scripted clicks.
    await new Promise((resolve) => {
      setTimeout(resolve, 250);
    });
  }
  if (!fullElement()) {
    const element = player.video.controls ? player.video : player.container;
    try {
      await element.requestFullscreen();
    } catch (error) {
      if (!(await fill(element))) {
        throw error;
      }
    }
  }
}

/**
 * Starts a video, and does not wait for it: what it has to load first may never come. Without a
 * click, browsers let a page play videos only silently. That is better than not at all.
 */
function play(player: Player, onSilent: () => void): void {
  const { video } = player;
  if (
    video.networkState === video.NETWORK_EMPTY ||
    video.networkState === video.NETWORK_NO_SOURCE
  ) {
    // There is nothing to play until the site says what, which it does when somebody clicks.
    const button = findControl(player, PLAY);
    if (button || !closest(video, "a[href]")) {
      clickMiddle(button ?? video);
      return;
    }
  }
  video.play().catch((error: unknown) => {
    const isRefused = error instanceof DOMException && error.name === "NotAllowedError";
    if (isRefused && !video.muted) {
      video.muted = true;
      video.play().then(onSilent, () => {});
    }
  });
}

/** `onSilent`: it plays, but may not be heard yet. */
export async function operatePlayer(
  player: Player,
  op: PlayerOp,
  onSilent: () => void = () => {},
): Promise<void> {
  const { video } = player;
  switch (op.type) {
    case "toggle":
      if (video.paused) {
        play(player, onSilent);
      } else {
        video.pause();
      }
      break;
    case "start":
      video.muted = false;
      if (video.volume === 0) {
        video.volume = 0.5;
      }
      // Turning the sound on can stop it, where the browser wants a click first.
      await new Promise((resolve) => {
        setTimeout(resolve);
      });
      if (video.paused) {
        play(player, onSilent);
      }
      break;
    case "skip":
      await skip(video, op.by);
      break;
    case "seek":
      seek(video, op.by);
      break;
    case "volume": {
      const from = video.muted ? 0 : video.volume;
      const volume = Math.min(1, Math.max(0, from + op.by));
      video.volume = volume;
      video.muted = volume === 0;
      break;
    }
    case "fullscreen":
      await toggleFullscreen(player);
      break;
    case "captions":
      toggleCaptions(player);
      break;
    case "speed":
      changeSpeed(video, op.by);
      break;
    case "float":
      await toggleFloating(video);
      break;
    // These only move the focus, which the agent sees to.
    case "controls":
    case "focus":
    case "watch":
    case "leave":
      break;
  }
}
