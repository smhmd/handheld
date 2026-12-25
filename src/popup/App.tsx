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

const MODES: { mode: SiteMode; label: string }[] = [
  { mode: "auto", label: "Auto" },
  { mode: "on", label: "Pad Mode" },
  { mode: "off", label: "Page" },
];

const row = "flex h-10 w-full cursor-pointer items-center rounded-lg px-3 text-left";

/** Who gets the controller on this site. */
export function PopupApp({ initial, host }: PopupAppProps) {
  const [settings, update] = useSettings(initial);
  return (
    <main className="w-52 p-2">
      <h1 className="sr-only">Pad Mode</h1>
      {host !== null && (
        <RadioGroup
          aria-label={`Controller on ${host}`}
          value={siteMode(host, settings.sites)}
          onValueChange={(mode: SiteMode) => update({ sites: { ...settings.sites, [host]: mode } })}
        >
          {MODES.map(({ mode, label }) => (
            <label key={mode} className={`${row} has-[[data-checked]]:bg-raised`}>
              <Radio.Root value={mode} className="sr-only" />
              {label}
            </label>
          ))}
        </RadioGroup>
      )}
      <button type="button" className={row} onClick={() => void chrome.runtime.openOptionsPage()}>
        Settings
      </button>
    </main>
  );
}
