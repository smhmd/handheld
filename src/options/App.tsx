import { useId, useRef, useState } from "react";

import { Icon } from "../overlays/Icon.tsx";
import { glyphLabel } from "../pad/glyphs.ts";
import { ACTIONS, BINDABLE_BUTTONS } from "../shared/actions.ts";
import { type Settings } from "../shared/settings.ts";
import { Amount, buttonStyle, Choice, Picker, Row, Toggle } from "./controls.tsx";
import { Glyph } from "./Glyph.tsx";
import { useSettings } from "./use-settings.ts";

export interface OptionsAppProps {
  initial: Settings;
  microphone: PermissionState;
}

export function OptionsApp({ initial, microphone }: OptionsAppProps) {
  const [settings, update] = useSettings(initial);
  const family = settings.glyphs === "auto" ? "xbox" : settings.glyphs;
  return (
    <main className="mx-auto max-w-xl px-6 py-10">
      <h1 className="sr-only">Pad Mode</h1>
      <Toggle
        label="Vibration"
        value={settings.haptics}
        onChange={(haptics) => update({ haptics })}
      />
      <VibrationTest />
      <Toggle label="Sounds" value={settings.sounds} onChange={(sounds) => update({ sounds })} />
      <Toggle
        label="Button prompts"
        value={settings.promptBar}
        onChange={(promptBar) => update({ promptBar })}
      />
      <Toggle
        label="On-screen keyboard"
        value={settings.keyboard}
        onChange={(keyboard) => update({ keyboard })}
      />
      <Microphone initial={microphone} />
      <Amount
        label="Size"
        min={0.8}
        max={1.6}
        value={settings.hudScale}
        onChange={(hudScale) => update({ hudScale })}
      />
      <Amount
        label="Scroll speed"
        min={0.4}
        max={2.5}
        value={settings.scrollSpeed}
        onChange={(scrollSpeed) => update({ scrollSpeed })}
      />
      <Amount
        label="Cursor speed"
        min={0.4}
        max={2.5}
        value={settings.cursorSpeed}
        onChange={(cursorSpeed) => update({ cursorSpeed })}
      />
      <Amount
        label="Stick deadzone"
        min={0.05}
        max={0.5}
        value={settings.deadzone}
        onChange={(deadzone) => update({ deadzone })}
      />
      <Choice
        label="Button symbols"
        value={settings.glyphs}
        options={{
          auto: "Auto",
          xbox: "Xbox",
          playstation: "PlayStation",
          nintendo: "Nintendo",
          steamdeck: "Steam Deck",
        }}
        onChange={(glyphs) => update({ glyphs })}
      />
      <Choice
        label="Confirm button"
        value={settings.swapConfirm}
        options={{ auto: "Auto", off: "Bottom", on: "Right" }}
        onChange={(swapConfirm) => update({ swapConfirm })}
      />

      <div className="mt-10 mb-1 flex justify-end gap-2 text-sm text-slate-400">
        <span className="w-48 pl-3.5">Tap</span>
        <span className="w-48 pl-3.5">Hold</span>
      </div>
      {BINDABLE_BUTTONS.map((button) => {
        const name = glyphLabel(button, family, false);
        return (
          <div key={button} className="flex min-h-12 items-center gap-2">
            <span className="mr-auto">
              <Glyph name={button} family={family} />
            </span>
            <Picker
              label={`${name}, tap`}
              value={settings.taps[button]}
              options={ACTIONS}
              onChange={(action) => update({ taps: { ...settings.taps, [button]: action } })}
            />
            <Picker
              label={`${name}, hold`}
              value={settings.holds[button]}
              options={ACTIONS}
              onChange={(action) => update({ holds: { ...settings.holds, [button]: action } })}
            />
          </div>
        );
      })}

      <div className="mt-10">
        {Object.entries(settings.sites).map(([host, mode]) => (
          <Choice
            key={host}
            label={host}
            value={mode}
            options={{ auto: "Auto", on: "Pad Mode", off: "Page" }}
            onChange={(next) => update({ sites: { ...settings.sites, [host]: next } })}
          />
        ))}
      </div>
    </main>
  );
}

function VibrationTest() {
  const icon = useRef<HTMLSpanElement>(null);
  const test = () => {
    icon.current?.animate(
      [0, -9, 8, -7, 6, -4, 2, 0].map((degrees) => ({ rotate: `${degrees}deg` })),
      { duration: 450 },
    );
    navigator
      .getGamepads()
      .find((pad) => pad !== null)
      ?.vibrationActuator?.playEffect("dual-rumble", {
        duration: 450,
        strongMagnitude: 0.7,
        weakMagnitude: 0.9,
      })
      .catch(() => null);
  };
  const id = useId();
  return (
    <Row label="Test vibration" labelId={id}>
      <button type="button" className={buttonStyle} aria-labelledby={id} onClick={test}>
        <span ref={icon}>
          <Icon name="vibration" className="size-6" />
        </span>
      </button>
    </Row>
  );
}

function Microphone({ initial }: { initial: PermissionState }) {
  const id = useId();
  const [state, setState] = useState(initial);
  if (state === "granted") {
    return null;
  }
  const allow = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    for (const track of stream?.getTracks() ?? []) {
      track.stop();
    }
    setState((await navigator.permissions.query({ name: "microphone" })).state);
  };
  return (
    <Row label="Voice typing" labelId={id}>
      <button
        type="button"
        className={buttonStyle}
        aria-labelledby={id}
        onClick={() => void allow()}
      >
        {state === "denied" ? "Blocked by Chrome" : "Allow microphone"}
      </button>
    </Row>
  );
}
