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
    <main className="w-80 bg-zinc-950 p-4 text-zinc-100">
      <h1 className="text-base font-semibold tracking-tight">Pad Mode</h1>
      {host === null ? (
        <p className="mt-2 text-sm text-zinc-400">
          Chrome does not let extensions work on this page.
        </p>
      ) : (
        <fieldset className="mt-3">
          <legend className="text-sm text-zinc-400">On {host}</legend>
          {MODES.map(({ mode, label, hint }) => (
            <label key={mode} className="mt-2 flex items-center gap-3 rounded-lg bg-zinc-900 p-3">
              <input
                type="radio"
                name="mode"
                className="h-5 w-5 accent-blue-500"
                checked={current === mode}
                onChange={() => update({ sites: { ...settings.sites, [host]: mode } })}
              />
              <span>
                <span className="block text-sm">{label}</span>
                <span className="block text-xs text-zinc-400">{hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <button
        type="button"
        className="mt-3 h-10 w-full rounded-lg bg-zinc-800 text-sm"
        onClick={() => void chrome.runtime.openOptionsPage()}
      >
        Settings
      </button>
    </main>
  );
}
