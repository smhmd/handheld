import { useId } from "react";

import { type GlyphName, glyphLabel, type PadFamily } from "../pad/glyphs.ts";
import {
  type ActionId,
  ACTIONS,
  type BindableButton,
  BINDABLE_BUTTONS,
  DEFAULT_HOLDS,
  DEFAULT_TAPS,
} from "../shared/actions.ts";
import { type Settings } from "../shared/settings.ts";
import { buttonStyle, Group, Picker, Row } from "./controls.tsx";
import { Glyph } from "./Glyph.tsx";

interface ButtonMapProps {
  settings: Settings;
  family: PadFamily;
  onChange: (change: Partial<Settings>) => void;
}

const FIXED: { glyphs: GlyphName[]; does: string }[] = [
  { glyphs: ["dpad", "ls"], does: "Move" },
  { glyphs: ["rs"], does: "Scroll" },
  { glyphs: ["lt", "rt"], does: "Scroll, faster the further you pull" },
  {
    glyphs: ["view", "menu"],
    does: "Hold both to give the controller to the page, or take it back",
  },
];

export function ButtonMap({ settings, family, onChange }: ButtonMapProps) {
  return (
    <>
      <p className="mb-5 px-1 text-slate-300">
        A tap is for the page you are on. Holding is for the browser around it. A button with
        something on hold acts when you let go, so give the ones you use most nothing to hold.
      </p>
      <Group>
        {BINDABLE_BUTTONS.map((button) => (
          <ButtonRow
            key={button}
            button={button}
            family={family}
            tap={settings.taps[button]}
            hold={settings.holds[button]}
            onTap={(action) => onChange({ taps: { ...settings.taps, [button]: action } })}
            onHold={(action) => onChange({ holds: { ...settings.holds, [button]: action } })}
          />
        ))}
      </Group>
      <Group title="Always the same">
        {FIXED.map(({ glyphs, does }) => (
          <Row
            key={does}
            label={
              <span className="flex items-center gap-3">
                {glyphs.map((glyph) => (
                  <Glyph key={glyph} name={glyph} family={family} />
                ))}
                {does}
              </span>
            }
          />
        ))}
      </Group>
      <button
        type="button"
        className={buttonStyle}
        onClick={() => onChange({ taps: DEFAULT_TAPS, holds: DEFAULT_HOLDS })}
      >
        Restore default buttons
      </button>
    </>
  );
}

interface ButtonRowProps {
  button: BindableButton;
  family: PadFamily;
  tap: ActionId;
  hold: ActionId;
  onTap: (action: ActionId) => void;
  onHold: (action: ActionId) => void;
}

function ButtonRow({ button, family, tap, hold, onTap, onHold }: ButtonRowProps) {
  const id = useId();
  return (
    <Row
      label={
        <span className="flex items-center gap-3">
          <Glyph name={button} family={family} />
          <span id={id} className="sr-only">
            {glyphLabel(button, family, false)}
          </span>
        </span>
      }
    >
      <span id={`${id}-tap`} className="text-sm text-slate-400">
        Tap
      </span>
      <Picker
        labelledBy={`${id} ${id}-tap`}
        value={tap}
        options={ACTIONS}
        onChange={onTap}
        className="w-48"
      />
      <span id={`${id}-hold`} className="ml-2 text-sm text-slate-400">
        Hold
      </span>
      <Picker
        labelledBy={`${id} ${id}-hold`}
        value={hold}
        options={ACTIONS}
        onChange={onHold}
        className={hold === "none" ? "w-48 text-slate-400" : "w-48"}
      />
    </Row>
  );
}
