import { type Button, type Direction } from "../pad/buttons.ts";
import { type Cue } from "../session/feedback.ts";
import { type ActionId } from "../shared/actions.ts";
import {
  type AgentCommand,
  type AgentReply,
  type Analog,
  type PlayerState,
  type TabAction,
} from "../shared/messages.ts";
import { type Settings } from "../shared/settings.ts";
import { type Deed, type Meaning, type Place, type Prompt } from "./controls.ts";
import { type Ui } from "./ui.ts";

/** One meaning of the buttons. The topmost layer gets input first. */
export interface Layer {
  readonly name: string;
  /** Its buttons are the ones described in `controls.ts` for this place. Others use `press`. */
  readonly place?: Place;
  /** The right stick and triggers scroll the page, as they do without any layer. */
  readonly scrolls?: boolean;
  /** For layers without a place. */
  prompts?(): Prompt[];
  /** Return true if the button was used; otherwise what it is set to do is done. */
  press?(button: Button): boolean;
  /** For layers without a place: what of the page's holds makes sense in there as well. */
  heldFor?(action: ActionId): Meaning | null;
  /** Return false for what means the same everywhere, which the host does. */
  perform?(deed: Deed): boolean;
  release?(button: Button): void;
  /** `aside`: the other direction, for a stick held between two. */
  step?(dir: Direction, stick: boolean, repeat: boolean, aside?: Direction): void;
  /** Every frame, for sticks and triggers. */
  tick?(frame: Analog, seconds: number): void;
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
  /** The cursor stays on from page to page, so whoever outlives them has to know. */
  noteCursor(isOn: boolean): void;
  cue(cue: Cue): void;
  refresh(): void;
}
