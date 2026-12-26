import { type Button, type Direction } from "../pad/buttons.ts";
import { type PadFrame } from "../pad/reader.ts";
import { type PlayerOp } from "../shared/messages.ts";
import { type HostApi, type Layer } from "./layer.ts";
import { type Prompt } from "./ui.ts";

const STEP_SECONDS = 10;
const JUMP_SECONDS = 30;
/** At full trigger. Squaring the trigger leaves fine control at the start of its travel. */
const SCRUB_SECONDS_PER_SECOND = 90;
const FLUSH_SECONDS = 0.15;

/** The pad as a media remote. */
export class PlayerLayer implements Layer {
  readonly name = "player";
  readonly holds = true;
  private readonly host: HostApi;
  private readonly isPage: boolean;
  private scrub = 0;
  private volume = 0;
  private sinceFlush = 0;

  /** `isPage`: the page is about this video, so B leaves the page and not only the remote. */
  constructor(host: HostApi, isPage: boolean) {
    this.host = host;
    this.isPage = isPage;
  }

  /** On a page, the triggers and right stick still scroll it. */
  get scrolls(): boolean {
    return !this.host.player?.fullscreen;
  }

  prompts(): Prompt[] {
    const { player } = this.host;
    return [
      { glyphs: ["a"], label: player?.paused ? "Play" : "Pause" },
      { glyphs: ["x"], label: player?.skip ?? "Captions" },
      { glyphs: ["view"], label: player?.fullscreen ? "Exit fullscreen" : "Fullscreen" },
    ];
  }

  press(button: Button): boolean {
    const { player } = this.host;
    switch (button) {
      case "a":
        this.operate({ type: "toggle" });
        return true;
      case "x":
        this.operate({ type: player?.skip ? "skip" : "captions" });
        return true;
      case "view":
        this.operate({ type: "fullscreen" });
        return true;
      case "lb":
      case "rb":
        if (!player?.fullscreen) {
          return false;
        }
        this.operate({ type: "seek", by: button === "lb" ? -JUMP_SECONDS : JUMP_SECONDS });
        return true;
      case "b":
        this.host.cue("back");
        if (player?.fullscreen) {
          void this.host.command({ type: "back" });
          return true;
        }
        this.host.close(this);
        void (this.isPage ? this.host.back() : this.host.act({ type: "wake" }));
        return true;
      case "r3":
        this.operate(player?.muted ? { type: "start" } : { type: "volume", by: -1 });
        return true;
      case "l3":
        // The page behind a video is not what this would act on.
        return player?.fullscreen === true;
      default:
        return false;
    }
  }

  step(dir: Direction): void {
    if (dir === "left" || dir === "right") {
      this.operate({ type: "seek", by: dir === "left" ? -STEP_SECONDS : STEP_SECONDS });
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
  private readonly host: HostApi;
  private readonly player: PlayerLayer;

  constructor(host: HostApi, player: PlayerLayer) {
    this.host = host;
    this.player = player;
  }

  prompts(): Prompt[] {
    return [
      { glyphs: ["a"], label: "Select" },
      { glyphs: ["b"], label: "Done" },
    ];
  }

  press(button: Button): boolean {
    if (button === "a") {
      this.host.cue("select");
      void this.host.act({ type: "activate" });
    } else if (button === "b") {
      this.host.cue("back");
      void this.host.command({ type: "back" });
      this.host.close(this);
    }
    return button !== "menu";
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
