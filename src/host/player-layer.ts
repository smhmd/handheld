import { type Button, type Direction } from "../pad/buttons.ts";
import { type PadFrame } from "../pad/reader.ts";
import { type PlayerOp, type PlayerState } from "../shared/messages.ts";
import { playTime, repeatedSeek, STEP_SECONDS } from "./clock.ts";
import { type Deed, type Prompt } from "./controls.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { type Status } from "./ui.ts";

const JUMP_SECONDS = 30;
/** At full trigger. Squaring the trigger leaves fine control at the start of its travel. */
const SCRUB_SECONDS_PER_SECOND = 90;
const FLUSH_SECONDS = 0.15;
/** Skip and captions share a button, and a press meant for the one must not turn on the other. */
const AFTER_SKIP_MS = 1000;

export interface PlayerOptions {
  /** The page is about this video, so B leaves the page and not only the video. */
  isPage: boolean;
  /** Came from elsewhere on the page, so leaving full screen goes back there. */
  fromPage: boolean;
}

/** The pad as a media remote. */
export class PlayerLayer implements Layer {
  readonly name = "player";
  readonly holds = true;
  readonly isPage: boolean;
  readonly fromPage: boolean;
  private readonly host: HostApi;
  private scrub = 0;
  private volume = 0;
  private sinceFlush = 0;
  private soughtAt = 0;
  private skipGoneAt = -Infinity;

  constructor(host: HostApi, { isPage, fromPage }: PlayerOptions) {
    this.host = host;
    this.isPage = isPage;
    this.fromPage = fromPage;
  }

  get place(): "video" | "fullscreen" {
    return this.host.player?.fullscreen ? "fullscreen" : "video";
  }

  /** On a page, the triggers and right stick still scroll it. */
  get scrolls(): boolean {
    return this.place === "video";
  }

  status(): Status | null {
    const { player, playerAge } = this.host;
    if (!player) {
      return null;
    }
    return { icon: player.paused ? "pause" : "play", text: playTime(player, playerAge) };
  }

  /** The video's state has changed from `before`. */
  changed(before: PlayerState | null): void {
    if (before?.skip && !this.host.player?.skip) {
      this.skipGoneAt = performance.now();
    }
  }

  perform(deed: Deed): boolean {
    const { player } = this.host;
    switch (deed) {
      case "play":
        this.operate({ type: "toggle" });
        return true;
      case "skip":
        this.operate({ type: "skip" });
        return true;
      case "captions":
        if (performance.now() - this.skipGoneAt > AFTER_SKIP_MS) {
          this.operate({ type: "captions" });
        }
        return true;
      case "fill-screen":
        this.operate({ type: "fullscreen" });
        return true;
      case "jump-back":
      case "jump-ahead":
        this.operate({
          type: "seek",
          by: deed === "jump-back" ? -JUMP_SECONDS : JUMP_SECONDS,
        });
        return true;
      case "mute":
        this.operate(player?.muted ? { type: "start" } : { type: "volume", by: -1 });
        return true;
      case "exit-fullscreen":
        this.host.cue("back");
        void this.host.command({ type: "back" });
        return true;
      case "leave-video":
        this.host.cue("back");
        this.host.close(this);
        void (this.isPage ? this.host.back() : this.host.act({ type: "wake" }));
        return true;
      case "cursor":
        // It points at the page, so the pad is done with the video.
        this.host.close(this);
        return false;
      default:
        return false;
    }
  }

  step(dir: Direction, _stick: boolean, repeat: boolean): void {
    if (dir === "left" || dir === "right") {
      const now = performance.now();
      const by = repeat
        ? repeatedSeek(this.host.player?.duration ?? null, now - this.soughtAt)
        : STEP_SECONDS;
      this.soughtAt = now;
      this.operate({ type: "seek", by: dir === "left" ? -by : by });
      return;
    }
    // Below a video on a page are its comments and suggestions. In fullscreen there is only the
    // player, so both ways lead to the site's own buttons.
    if (dir === "down" && !this.host.player?.fullscreen) {
      this.host.close(this);
      void this.host.act({ type: "move", dir });
      return;
    }
    void this.host.command({ type: "player", op: { type: "controls" } }).then((reply) => {
      if (reply?.outcome.type !== "moved") {
        return;
      }
      if (this.host.isTop(this)) {
        this.host.open(new PlayerControlsLayer(this.host, this));
      } else {
        // Something else was opened while the controls were appearing.
        void this.host.command({ type: "back" });
      }
    });
  }

  tick(frame: PadFrame, seconds: number): void {
    if (this.scrolls) {
      return;
    }
    const trigger = frame.rt - frame.lt;
    this.scrub += Math.sign(trigger) * trigger ** 2 * SCRUB_SECONDS_PER_SECOND * seconds;
    this.volume -= frame.right.y * seconds * 0.7;
    this.sinceFlush += seconds;
    if (this.sinceFlush < FLUSH_SECONDS) {
      return;
    }
    this.sinceFlush = 0;
    if (Math.abs(this.scrub) >= 1) {
      this.send({ type: "seek", by: this.scrub });
      this.scrub = 0;
    }
    if (Math.abs(this.volume) >= 0.02) {
      this.send({ type: "volume", by: this.volume });
      this.volume = 0;
    }
  }

  private operate(op: PlayerOp): void {
    this.host.cue("select");
    this.send(op);
  }

  private send(op: PlayerOp): void {
    void this.host.command({ type: "player", op }).then(() => this.host.refresh());
  }
}

/** Spatial focus inside the player, for quality menus and anything else the site offers. */
export class PlayerControlsLayer implements Layer {
  readonly name = "player-controls";
  readonly place = "video-buttons";
  readonly holds = true;
  private readonly host: HostApi;
  private readonly player: PlayerLayer;

  constructor(host: HostApi, player: PlayerLayer) {
    this.host = host;
    this.player = player;
  }

  perform(deed: Deed): boolean {
    switch (deed) {
      case "press":
        this.host.cue("select");
        void this.host.act({ type: "activate" });
        return true;
      case "leave-buttons":
        this.host.cue("back");
        this.leave();
        return true;
      case "fill-screen":
      case "exit-fullscreen":
        this.leave();
        return this.player.perform(deed);
      default:
        return false;
    }
  }

  step(dir: Direction): void {
    void this.host.command({ type: "move", dir }).then((reply) => {
      if (reply?.outcome.type === "edge" && !this.host.player?.fullscreen) {
        // Walked past the player's controls on a normal page: leave the player and carry on.
        void this.host.command({ type: "back" });
        this.host.close(this.player);
        void this.host.act({ type: "move", dir });
        return;
      }
      if (reply?.outcome.type === "moved" || reply?.outcome.type === "scrolled") {
        this.host.cue("move");
      } else if (reply?.outcome.type === "edge") {
        this.host.cue("edge");
      }
      this.host.refresh();
    });
  }

  private leave(): void {
    void this.host.command({ type: "back" });
    this.host.close(this);
  }
}

/** A slider on the page, held by the D-pad until released. */
export class AdjustLayer implements Layer {
  readonly name = "adjust";
  private readonly host: HostApi;

  constructor(host: HostApi) {
    this.host = host;
  }

  prompts(): Prompt[] {
    return [
      { glyphs: ["left", "right"], label: "Adjust" },
      { glyphs: ["a"], label: "Done" },
    ];
  }

  press(button: Button): boolean {
    if (button === "a" || button === "b") {
      this.host.cue("back");
      this.host.close(this);
    }
    return true;
  }

  step(dir: Direction): void {
    this.host.cue("move");
    void this.host.command({ type: "adjust", dir });
  }
}
