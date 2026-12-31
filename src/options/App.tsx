import { type ReactNode, useId, useRef } from "react";

import { Glyph } from "../controller/Glyph.tsx";
import { PadDrawing } from "../controller/PadDrawing.tsx";
import { type Controller, useController } from "../controller/use-controller.ts";
import { Icon } from "../overlays/Icon.tsx";
import { glyphLabel, physicalButton } from "../pad/glyphs.ts";
import { ACTIONS, BINDABLE_BUTTONS } from "../shared/actions.ts";
import { ask } from "../shared/messages.ts";
import { type Settings } from "../shared/settings.ts";
import { SITE_MODES } from "../shared/sites.ts";
import { Amount, buttonStyle, Choice, Picker, Row, Toggle } from "./controls.tsx";
import { useSettings } from "./use-settings.ts";

export interface OptionsAppProps {
  initial: Settings;
  lastId: string;
}

export function OptionsApp({ initial, lastId }: OptionsAppProps) {
  const [settings, update] = useSettings(initial);
  const controller = useController(settings, lastId);
  const { family, swapped } = controller;
  const sites = Object.entries(settings.sites);
  return (
    <div className="mx-auto max-w-2xl px-6 pt-8 pb-28">
      <header className="flex items-center gap-3">
        <img src="/favicon.svg" alt="" className="size-9" />
        <h1 className="mr-auto text-2xl font-bold tracking-tight">Handheld</h1>
        <button
          type="button"
          className={buttonStyle}
          onClick={() => void ask("tab", { action: { type: "welcome" } })}
        >
          Set up again
        </button>
      </header>
      <main>
        <Group title="Controller">
          <LiveController controller={controller} deadzone={settings.deadzone} />
          <Toggle
            label="Vibration"
            value={settings.haptics}
            onChange={(haptics) => update({ haptics })}
          />
          <VibrationTest />
          <Amount
            label="Stick deadzone"
            hint="Turn it up if things move by themselves. A stick counts once its dot leaves the pink circle."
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
            hint="Auto is the right one on Nintendo controllers, and the bottom one on others."
            value={settings.swapConfirm}
            options={{ auto: "Auto", off: "Bottom", on: "Right" }}
            onChange={(swapConfirm) => update({ swapConfirm })}
          />
        </Group>

        <Group title="Screen">
          <Toggle
            label="Button hints"
            value={settings.promptBar}
            onChange={(promptBar) => update({ promptBar })}
          />
          <Toggle
            label="On-screen keyboard"
            value={settings.keyboard}
            onChange={(keyboard) => update({ keyboard })}
          />
          <Amount
            label="Size"
            hint="Of everything Handheld shows."
            min={0.8}
            max={1.6}
            value={settings.hudScale}
            onChange={(hudScale) => update({ hudScale })}
          />
          <Toggle
            label="Sounds"
            value={settings.sounds}
            onChange={(sounds) => update({ sounds })}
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
        </Group>

        <Group title="Buttons">
          <Choice
            label="Hold time"
            hint="How long to hold a button before it does its other job."
            value={settings.holdTime}
            options={{ short: "Short", normal: "Normal", long: "Long" }}
            onChange={(holdTime) => update({ holdTime })}
          />
          <div
            className="mt-3 mb-1 flex justify-end gap-2 text-sm text-slate-400"
            aria-hidden="true"
          >
            <span className="w-52 pl-3.5 max-sm:w-32">Tap</span>
            <span className="w-52 pl-3.5 max-sm:w-32">Hold</span>
          </div>
          {BINDABLE_BUTTONS.map((button) => {
            const name = glyphLabel(button, family, swapped);
            const isDown = controller.pad?.held.some(
              (held) => held === physicalButton(button, swapped),
            );
            return (
              <div key={button} className="-mx-3 flex min-h-12 items-center gap-2 px-3">
                <span
                  className={`mr-auto rounded-full ${isDown ? "shadow-[0_0_0_3px_var(--color-lit)]" : ""}`}
                >
                  <Glyph name={button} family={family} swapped={swapped} />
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
        </Group>

        <Group title="Sites">
          <p className="mb-2 leading-relaxed text-slate-400">
            Handheld is enabled on every site, except in games. To disable or enable it on the one
            you are on, hold{" "}
            <Glyph name="view" family={family} className="inline-block h-6 align-middle" /> +{" "}
            <Glyph name="menu" family={family} className="inline-block h-6 align-middle" />.
          </p>
          {sites.map(([host, mode]) => (
            <Choice
              key={host}
              label={host}
              hint={SITE_MODES[mode].meaning}
              value={mode}
              options={{
                auto: SITE_MODES.auto.label,
                on: SITE_MODES.on.label,
                off: SITE_MODES.off.label,
              }}
              onChange={(next) => update({ sites: { ...settings.sites, [host]: next } })}
            />
          ))}
        </Group>
      </main>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-10 border-t border-white/12 pt-6">
      <h2 id={id} className="mb-2 text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function LiveController({ controller, deadzone }: { controller: Controller; deadzone: number }) {
  const { pad, family } = controller;
  return (
    <div className="my-6 text-center">
      <PadDrawing
        family={family}
        pad={pad}
        deadzone={deadzone}
        className={`mx-auto w-80 transition-opacity ${pad ? "" : "opacity-50"}`}
      />
      {!pad && <p className="mt-4 text-slate-400">Press a button to see it here.</p>}
    </div>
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
