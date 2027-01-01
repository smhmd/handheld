import { type Button, type Direction } from "../pad/buttons.ts";
import { type PadFrame } from "../pad/reader.ts";
import {
  type AgentCommand,
  type AgentReply,
  type PlayerState,
  type TabAction,
} from "../shared/messages.ts";
import { type Settings } from "../shared/settings.ts";
import { type Deed, type Place, type Prompt } from "./controls.ts";
import { type Cue } from "./feedback.ts";
import { type Status, type Ui } from "./ui.ts";

/** One meaning of the buttons. The topmost layer gets input first. */
export interface Layer {
  readonly name: string;
  /** Its buttons are the ones described in `controls.ts` for this place. Others use `press`. */
  readonly place?: Place;
  /** The right stick and triggers scroll the page, as they do without any layer. */
  readonly scrolls?: boolean;
  /** Buttons with a hold keep it here, so their taps wait for release. Menus stay instant. */
  readonly holds?: boolean;
  /** For layers without a place. */
  prompts?(): Prompt[];
  /** Shown before the prompts. Asked for every frame. */
  status?(): Status | null;
  /** Return true if the button was used; otherwise what it is set to do is done. */
  press?(button: Button): boolean;
  /** Return false for what means the same everywhere, which the host does. */
  perform?(deed: Deed): boolean;
  release?(button: Button): void;
  /** `aside`: the other direction, for a stick held between two. */
  step?(dir: Direction, stick: boolean, repeat: boolean, aside?: Direction): void;
  /** Every frame, for sticks and triggers. */
  tick?(frame: PadFrame, seconds: number): void;
  /** Whether this is the topmost layer now. Called when that may have changed. */
  onTop?(isOnTop: boolean): void;
  /** Called once when the layer goes away, however that happens. */
  closed?(): void;
}

/** What layers may do. */
export interface HostApi {
  readonly ui: Ui;
  readonly settings: Settings;
  readonly player: PlayerState | null;
  /** How long ago its state was read, in milliseconds. */
  readonly playerAge: number;
  /** The middle of the focused control on screen. */
  readonly focusPoint: { x: number; y: number } | null;
  command(command: AgentCommand): Promise<AgentReply | null>;
  /** Runs a command and follows up on its outcome, for example by opening the keyboard. */
  act(command: AgentCommand): Promise<void>;
  tab(action: TabAction): Promise<string | boolean | null>;
  /** What B does when nothing is open: leave the page. */
  back(): Promise<void>;
  open(layer: Layer): void;
  close(layer: Layer): void;
  /** Worth asking after waiting for anything: the user may have moved on. */
  isTop(layer: Layer): boolean;
  cue(cue: Cue): void;
  refresh(): void;
}
