import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useState } from "react";

import { useSettings } from "../options/use-settings.ts";
import { type LogStatus } from "../shared/log.ts";
import { ask } from "../shared/messages.ts";
import { type Settings, type SiteMode } from "../shared/settings.ts";
import { siteMode } from "../shared/sites.ts";

export interface PopupAppProps {
  initial: Settings;
  /** null on pages where extensions cannot run. */
  host: string | null;
  initialLog?: LogStatus;
}

const MODES: { mode: SiteMode; label: string }[] = [
  { mode: "auto", label: "Auto" },
  { mode: "on", label: "Handheld" },
  { mode: "off", label: "Page" },
];

const row = "flex h-10 w-full cursor-pointer items-center rounded-lg px-3 text-left";

function LogControls({ initial }: { initial: LogStatus }) {
  const [status, setStatus] = useState(initial);
  const [copied, setCopied] = useState(false);

  const flashCopied = (): void => {
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const start = async (): Promise<void> => {
    const next = await ask("log-start", {});
    if (next) {
      setStatus(next);
      setCopied(false);
    }
  };

  const stopAndCopy = async (): Promise<void> => {
    const result = await ask("log-stop", {});
    if (result) {
      setStatus(result.status);
      await navigator.clipboard.writeText(result.text);
      flashCopied();
    }
  };

  const copy = async (): Promise<void> => {
    const result = await ask("log-copy", {});
    if (result?.text) {
      await navigator.clipboard.writeText(result.text);
      flashCopied();
    }
  };

  return (
    <div className="mt-1 border-t border-white/10 pt-1">
      {status.recording ? (
        <button type="button" className={`${row} gap-2`} onClick={() => void stopAndCopy()}>
          <span className="inline-block size-2 rounded-full bg-red-500" />
          {copied ? "Copied log" : `Stop & copy log (${status.count})`}
        </button>
      ) : (
        <>
          <button type="button" className={row} onClick={() => void start()}>
            Record log
          </button>
          {status.count > 0 && (
            <button type="button" className={row} onClick={() => void copy()}>
              {copied ? "Copied log" : `Copy log (${status.count})`}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** Who gets the controller on this site. */
export function PopupApp({ initial, host, initialLog }: PopupAppProps) {
  const [settings, update] = useSettings(initial);
  return (
    <main className="w-52 p-2">
      <h1 className="sr-only">Handheld</h1>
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
      {DEV_LOGS && initialLog && <LogControls initial={initialLog} />}
    </main>
  );
}
