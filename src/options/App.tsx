import { Tabs } from "@base-ui/react/tabs";

import { Icon } from "../overlays/Icon.tsx";
import { type IconName } from "../pad/icons.ts";
import { type Settings } from "../shared/settings.ts";
import { ButtonMap } from "./ButtonMap.tsx";
import { Amount, buttonStyle, Choice, Group, Row, Toggle } from "./controls.tsx";
import { LivePad } from "./LivePad.tsx";
import { Microphone } from "./Microphone.tsx";
import { useSettings } from "./use-settings.ts";
import { VibrationTest } from "./Vibration.tsx";

export interface OptionsAppProps {
  initial: Settings;
  microphone: PermissionState;
}

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: "controller", label: "Controller", icon: "pad" },
  { id: "buttons", label: "Buttons", icon: "settings" },
  { id: "screen", label: "Screen", icon: "screen" },
  { id: "typing", label: "Typing", icon: "keyboard" },
  { id: "sites", label: "Sites", icon: "address" },
];

const panel = "min-w-0 flex-1 outline-0";

export function OptionsApp({ initial, microphone }: OptionsAppProps) {
  const [settings, update] = useSettings(initial);
  const family = settings.glyphs === "auto" ? "xbox" : settings.glyphs;
  const sites = Object.entries(settings.sites);
  return (
    <main className="min-h-screen bg-ground text-slate-100">
      <Tabs.Root
        defaultValue="controller"
        orientation="vertical"
        className="mx-auto flex max-w-5xl gap-10 px-8 pt-10 pb-24"
      >
        <div className="sticky top-10 w-48 shrink-0 self-start">
          <h1 className="mb-6 px-4 text-xl font-bold tracking-tight">Pad Mode Options</h1>
          <Tabs.List activateOnFocus className="flex flex-col gap-1">
            {TABS.map(({ id, label, icon }) => (
              <Tabs.Tab
                key={id}
                value={id}
                className="flex h-12 cursor-pointer items-center gap-3 rounded-xl px-4 text-left font-medium text-slate-300 hover:bg-white/5 data-[active]:bg-raised data-[active]:text-white"
              >
                <Icon name={icon} className="size-5" />
                {label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </div>

        <Tabs.Panel value="controller" className={panel}>
          <LivePad family={family} deadzone={settings.deadzone} />
          <Group title="Look">
            <Choice
              label="Button symbols"
              value={settings.glyphs}
              options={{
                auto: "Match the controller",
                xbox: "Xbox",
                playstation: "PlayStation",
                nintendo: "Nintendo",
                steamdeck: "Steam Deck",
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
          </Group>
          <Group title="Feel">
            <Toggle
              label="Vibration"
              hint="A light tick as you move and select"
              value={settings.haptics}
              onChange={(haptics) => update({ haptics })}
            />
            <Row label="Try it">
              <VibrationTest isOn={settings.haptics} />
            </Row>
            <Amount
              label="Stick deadzone"
              hint="Raise it if things move by themselves"
              min={0.05}
              max={0.5}
              ends={["Small", "Large"]}
              value={settings.deadzone}
              onChange={(deadzone) => update({ deadzone })}
            />
            <Amount
              label="Scrolling"
              min={0.4}
              max={2.5}
              ends={["Slow", "Fast"]}
              value={settings.scrollSpeed}
              onChange={(scrollSpeed) => update({ scrollSpeed })}
            />
            <Amount
              label="Cursor"
              min={0.4}
              max={2.5}
              ends={["Slow", "Fast"]}
              value={settings.cursorSpeed}
              onChange={(cursorSpeed) => update({ cursorSpeed })}
            />
          </Group>
        </Tabs.Panel>

        <Tabs.Panel value="buttons" className={panel}>
          <ButtonMap settings={settings} family={family} onChange={update} />
        </Tabs.Panel>

        <Tabs.Panel value="screen" className={panel}>
          <Group>
            <Toggle
              label="Button prompts"
              hint="A small reminder in the corner that fades away"
              value={settings.promptBar}
              onChange={(promptBar) => update({ promptBar })}
            />
            <Amount
              label="Size of prompts, menus and keyboard"
              min={0.8}
              max={1.6}
              ends={["Small", "Large"]}
              value={settings.hudScale}
              onChange={(hudScale) => update({ hudScale })}
            />
            <Toggle
              label="Sounds"
              value={settings.sounds}
              onChange={(sounds) => update({ sounds })}
            />
          </Group>
        </Tabs.Panel>

        <Tabs.Panel value="typing" className={panel}>
          <Group>
            <Toggle
              label="On-screen keyboard"
              hint="Turn off to use the one from Steam or Windows"
              value={settings.keyboard}
              onChange={(keyboard) => update({ keyboard })}
            />
            <Microphone initial={microphone} />
          </Group>
        </Tabs.Panel>

        <Tabs.Panel value="sites" className={panel}>
          <p className="mb-5 px-1 text-slate-300">
            Games get the controller by themselves. To decide for a site, hold View and Menu
            together there.
          </p>
          <Group>
            {sites.length === 0 && <p className="py-5 text-slate-400">No sites decided yet.</p>}
            {sites.map(([host, mode]) => (
              <Row
                key={host}
                label={host}
                hint={mode === "on" ? "Always Pad Mode" : "The page gets the controller"}
              >
                <button
                  type="button"
                  className={buttonStyle}
                  aria-label={`Forget ${host}`}
                  onClick={() =>
                    update({ sites: Object.fromEntries(sites.filter(([other]) => other !== host)) })
                  }
                >
                  <Icon name="close" className="size-4" />
                  Forget
                </button>
              </Row>
            ))}
          </Group>
        </Tabs.Panel>
      </Tabs.Root>
    </main>
  );
}
