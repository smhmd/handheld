import { type Button, type Direction } from "../pad/buttons.ts";
import { type PadFrame } from "../pad/reader.ts";
import {
  type AgentCommand,
  type AgentReply,
  type PlayerState,
  type TabAction,
  type VoiceEvent,
} from "../shared/messages.ts";
import { type Settings } from "../shared/settings.ts";
import { type Cue } from "./feedback.ts";
import { type Prompt, type Ui } from "./ui.ts";

/** One meaning of the buttons. The topmost layer gets input first. */
export interface Layer {
  readonly name: string;
  /** The right stick and triggers scroll the page, as they do without any layer. */
  readonly scrolls?: boolean;
  /** Buttons with a hold keep it here, so their taps wait for release. Menus stay instant. */
  readonly holds?: boolean;
  prompts(): Prompt[];
  /** Return true if the button was used; otherwise the host tries the page-wide bindings. */
  press?(button: Button): boolean;
  release?(button: Button): void;
  step?(dir: Direction, stick: boolean): void;
  /** Every frame, for sticks and triggers. */
  tick?(frame: PadFrame, seconds: number): void;
  voice?(event: VoiceEvent): void;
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
  cue(cue: Cue): void;
  refresh(): void;
}
