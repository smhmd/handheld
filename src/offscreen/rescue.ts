import { PressTracker } from "../host/presses.ts";
import { type Button } from "../pad/buttons.ts";
import { detectFamily } from "../pad/glyphs.ts";
import { CARRY_OVER_MS, PadReader, type PadState } from "../pad/reader.ts";
import { type OffscreenPush, type TabAction } from "../shared/messages.ts";
import { DEFAULT_SETTINGS } from "../shared/settings.ts";

/** What still works on browser pages. B is what it is everywhere: back, and held, close the tab. */
const RESCUE: Partial<Record<Button, TabAction>> = {
  a: { type: "new" },
  b: { type: "go-back" },
  y: { type: "new" },
  menu: { type: "new" },
  lb: { type: "previous" },
  rb: { type: "next" },
};

type RescueSettings = NonNullable<OffscreenPush["settings"]>;

/** Turns the pad's state, whenever it is read, into tab actions. */
export class Rescue {
  private readonly reader: PadReader;
  private readonly presses: PressTracker;
  private readonly settings: RescueSettings;

  constructor(
    report: (action: TabAction) => void,
    now: number,
    settings: RescueSettings = DEFAULT_SETTINGS,
  ) {
    this.reader = new PadReader(now + CARRY_OVER_MS);
    this.settings = settings;
    this.presses = new PressTracker({
      top: () => undefined,
      hasLayer: () => false,
      holdOf: (button) => (button === "b" ? "close-tab" : null),
      holdTime: () => settings.holdTime,
      onTap: (button) => {
        const action = RESCUE[button];
        if (action) {
          report(action);
        }
        return false;
      },
      onHold: () => report({ type: "close" }),
      // Nothing can be drawn on these pages.
      onShowHold: () => {},
      onEndHold: () => {},
    });
  }

  read(pads: readonly (PadState | null)[], now: number): void {
    const { deadzone, swapConfirm } = this.settings;
    const isSwapped = (id: string): boolean =>
      swapConfirm === "auto" ? detectFamily(id) === "nintendo" : swapConfirm === "on";
    const pad = pads.find((candidate) => candidate !== null);
    if (!pad) {
      // Not shown by the browser until something is pressed, which then is no leftover.
      return;
    }
    const frame = this.reader.read(pads, now, {
      deadzone,
      swapConfirm: isSwapped(pad.id),
    });
    for (const button of frame?.pressed ?? []) {
      this.presses.press(button, now);
    }
    for (const button of frame?.released ?? []) {
      this.presses.release(button);
    }
    this.presses.tick(now);
  }
}
