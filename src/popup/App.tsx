import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";

import { useSettings } from "../options/use-settings.ts";
import { type Settings, type SiteMode } from "../shared/settings.ts";
import { siteMode } from "../shared/sites.ts";

export interface PopupAppProps {
  initial: Settings;
  /** null on pages where extensions cannot run. */
  host: string | null;
}

const MODES: { mode: SiteMode; label: string; hint: string }[] = [
  { mode: "auto", label: "Automatic", hint: "Steps aside for games" },
  { mode: "on", label: "Always Pad Mode", hint: "Even if the page uses the controller" },
  { mode: "off", label: "Passthrough", hint: "The page gets the controller" },
];

export function PopupApp({ initial, host }: PopupAppProps) {
  const [settings, update] = useSettings(initial);
  const current = host === null ? "auto" : siteMode(host, settings.sites);
  return (
    <main className="w-80 bg-ground p-4 text-slate-100">
      <h1 className="text-base font-semibold tracking-tight">Pad Mode</h1>
      {host === null ? (
        <p className="mt-2 text-sm text-slate-400">
          Chrome does not let extensions work on this page.
        </p>
      ) : (
        <RadioGroup
          aria-label={`On ${host}`}
          className="mt-1"
          value={current}
          onValueChange={(mode: SiteMode) => update({ sites: { ...settings.sites, [host]: mode } })}
        >
          <p className="truncate text-sm text-slate-400">On {host}</p>
          {MODES.map(({ mode, label, hint }) => (
            <label
              key={mode}
              className="mt-2 flex cursor-pointer items-center gap-3 rounded-xl bg-panel p-3 has-[[data-checked]]:bg-raised"
            >
              <Radio.Root
                value={mode}
                className="grid size-5 shrink-0 place-items-center rounded-full bg-white/15 data-[checked]:bg-accent"
              >
                <Radio.Indicator className="size-2 rounded-full bg-white" />
              </Radio.Root>
              <span>
                <span className="block text-sm">{label}</span>
                <span className="block text-xs text-slate-400">{hint}</span>
              </span>
            </label>
          ))}
        </RadioGroup>
      )}
      <button
        type="button"
        className="mt-3 h-10 w-full cursor-pointer rounded-xl bg-raised text-sm font-medium"
        onClick={() => void chrome.runtime.openOptionsPage()}
      >
        Settings
      </button>
    </main>
  );
}
