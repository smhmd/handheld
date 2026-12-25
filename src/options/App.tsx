import { glyphLabel } from "../pad/glyphs.ts";
import { ACTIONS, BINDABLE_BUTTONS, DEFAULT_BINDINGS } from "../shared/actions.ts";
import { type Settings } from "../shared/settings.ts";
import { Amount, Choice, Row, Section, Toggle } from "./controls.tsx";
import { Glyph } from "./Glyph.tsx";
import { Microphone } from "./Microphone.tsx";
import { useSettings } from "./use-settings.ts";

export interface OptionsAppProps {
  initial: Settings;
  microphone: PermissionState;
}

const button = "h-11 shrink-0 rounded-lg bg-zinc-800 px-5";

export function OptionsApp({ initial, microphone }: OptionsAppProps) {
  const [settings, update] = useSettings(initial);
  const family = settings.glyphs === "auto" ? "xbox" : settings.glyphs;
  const sites = Object.entries(settings.sites);
  return (
    <main className="min-h-screen bg-zinc-950 px-6 pt-8 pb-24 text-zinc-100">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">Pad Mode Options</h1>

        <Section title="Controller">
          <Choice
            label="Button symbols"
            value={settings.glyphs}
            options={{
              auto: "Match the controller",
              xbox: "Xbox",
              playstation: "PlayStation",
              nintendo: "Nintendo",
            }}
            onChange={(glyphs) => update({ glyphs })}
          />
          <Choice
            label="Confirm button"
            hint="Which face button selects"
            value={settings.swapConfirm}
            options={{ auto: "Match the controller", off: "Bottom", on: "Right" }}
            onChange={(swapConfirm) => update({ swapConfirm })}
          />
          <Choice
            label="Jump between whole items"
            hint="Videos, posts, results. The other one reaches every link and button"
            value={settings.jump}
            options={{ stick: "Left stick", dpad: "D-pad", off: "Neither" }}
            onChange={(jump) => update({ jump })}
          />
          <Amount
            label="Stick deadzone"
            hint="Raise it if focus or scrolling drifts"
            min={0.05}
            max={0.5}
            value={settings.deadzone}
            onChange={(deadzone) => update({ deadzone })}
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
          <Toggle
            label="Vibration"
            value={settings.haptics}
            onChange={(haptics) => update({ haptics })}
          />
        </Section>

        <Section title="On screen">
          <Toggle
            label="Button prompts"
            hint="Shown while you use the controller"
            value={settings.promptBar}
            onChange={(promptBar) => update({ promptBar })}
          />
          <Amount
            label="Size of prompts, menus and keyboard"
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
        </Section>

        <Section title="Typing">
          <Toggle
            label="On-screen keyboard"
            hint="Turn off to use the one from Steam or Windows"
            value={settings.keyboard}
            onChange={(keyboard) => update({ keyboard })}
          />
          <Microphone initial={microphone} />
        </Section>

        <Section title="Buttons">
          {BINDABLE_BUTTONS.map((name) => (
            <Choice
              key={name}
              label={glyphLabel(name, family, false)}
              icon={<Glyph name={name} family={family} />}
              value={settings.bindings[name]}
              options={ACTIONS}
              onChange={(action) => update({ bindings: { ...settings.bindings, [name]: action } })}
            />
          ))}
          <Row label="Default buttons">
            <button
              type="button"
              className={button}
              onClick={() => update({ bindings: DEFAULT_BINDINGS })}
            >
              Restore
            </button>
          </Row>
        </Section>

        <Section title="Sites">
          {sites.length === 0 && (
            <p className="py-4 text-zinc-400">
              No exceptions yet. Hold View and Menu together on a site to add one.
            </p>
          )}
          {sites.map(([host, mode]) => (
            <Row
              key={host}
              label={host}
              hint={mode === "on" ? "Always Pad Mode" : "The page gets the controller"}
            >
              <button
                type="button"
                className={button}
                onClick={() =>
                  update({
                    sites: Object.fromEntries(sites.filter(([other]) => other !== host)),
                  })
                }
              >
                Remove
              </button>
            </Row>
          ))}
        </Section>
      </div>
    </main>
  );
}
