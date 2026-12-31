import { useState } from "react";

import { PadDrawing } from "../controller/PadDrawing.tsx";
import { requestSiteAccess } from "../controller/site-access.ts";
import { controllerName, useController } from "../controller/use-controller.ts";
import { useSettings } from "../options/use-settings.ts";
import { type LogStatus } from "../shared/log.ts";
import { ask } from "../shared/messages.ts";
import { type Settings, setSiteMode, type SiteMode } from "../shared/settings.ts";
import { savedSite, siteMode } from "../shared/sites.ts";

export interface PopupAppProps {
  initial: Settings;
  initialLog?: LogStatus;
  /** The controller used last. */
  lastId: string;
  hasAccess: boolean;
  /** The page in front. */
  url: string;
}

const row =
  "flex h-10 w-full cursor-pointer items-center rounded-lg px-3 text-left hover:bg-raised";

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

const MODES: Record<SiteMode, { label: string; meaning: string }> = {
  auto: { label: "Auto", meaning: "Handheld has the controller, unless the page is a game." },
  on: { label: "Handheld", meaning: "Handheld always has the controller here." },
  off: { label: "Page", meaning: "The page always has the controller here." },
};

const isMode = (key: string): key is SiteMode => key in MODES;

/** Whose the controller is on the site in front. */
function Site({ host, sites }: { host: string; sites: Settings["sites"] }) {
  const mode = siteMode(host, sites);
  return (
    <fieldset className="border-t border-white/10 px-3 pt-3 pb-4">
      <legend className="sr-only">Who has the controller on {host}</legend>
      <p className="truncate font-medium" aria-hidden="true">
        {host}
      </p>
      <div className="mt-2.5 flex rounded-lg bg-raised p-1">
        {Object.keys(MODES)
          .filter(isMode)
          .map((id) => (
            <label
              key={id}
              className="flex h-8 flex-1 cursor-pointer items-center justify-center rounded-md text-sm font-medium has-checked:bg-white has-checked:text-slate-950 has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="mode"
                className="sr-only"
                checked={id === mode}
                onChange={() => void setSiteMode(savedSite(host, sites) ?? host, id)}
              />
              {MODES[id].label}
            </label>
          ))}
      </div>
      <p className="mt-2.5 text-sm text-slate-400">{MODES[mode].meaning}</p>
    </fieldset>
  );
}

/** The site in front, or null on pages of the browser, the add-on stores and ourselves. */
function siteOf(url: string): string | null {
  const isStore =
    /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|addons\.mozilla\.org)/;
  return /^https?:/.test(url) && !isStore.test(url) ? new URL(url).hostname : null;
}

export function PopupApp({ initial, initialLog, lastId, hasAccess, url }: PopupAppProps) {
  const [settings] = useSettings(initial);
  const { pad, id, family } = useController(settings, lastId);
  const [isAllowed, setIsAllowed] = useState(hasAccess);
  const host = siteOf(url);
  const isOurs = url.startsWith(chrome.runtime.getURL(""));
  return (
    <main className="w-72 p-2">
      <h1 className="sr-only">Handheld</h1>
      <div className="flex items-center gap-4 px-3 pt-2 pb-4">
        <PadDrawing
          family={id ? family : null}
          pad={pad}
          isWaiting={!pad}
          className="w-24 flex-none"
        />
        <p className="leading-snug">
          {id ? (
            <>
              <span className="font-medium">{bareName(controllerName(id))}</span>
              {!pad && <span className="block text-sm text-slate-400">Used last</span>}
            </>
          ) : (
            "Press a button on your controller"
          )}
        </p>
      </div>
      {!isAllowed && (
        <div className="border-t border-white/10 px-3 pt-3 pb-4">
          <p className="text-sm text-slate-300">
            Handheld needs your permission to work on websites. Nothing leaves your browser.
          </p>
          <button
            type="button"
            className="mt-2.5 h-9 cursor-pointer rounded-lg bg-white px-3.5 text-sm font-medium text-slate-950"
            onClick={() => void requestSiteAccess().then(setIsAllowed)}
          >
            Allow websites
          </button>
        </div>
      )}
      {isAllowed && host !== null && <Site host={host} sites={settings.sites} />}
      {isAllowed && host === null && !isOurs && (
        <p className="border-t border-white/10 px-3 pt-3 pb-4 text-sm text-slate-400">
          Your browser keeps extensions off this page.
        </p>
      )}
      <div className="border-t border-white/10 pt-1">
        <button
          type="button"
          className={row}
          onClick={() => void ask("tab", { action: { type: "welcome" } }).then(() => close())}
        >
          Set up again
        </button>
        <button type="button" className={row} onClick={() => void chrome.runtime.openOptionsPage()}>
          Settings
        </button>
      </div>
      {import.meta.env.MODE !== "production" && initialLog && <LogControls initial={initialLog} />}
    </main>
  );
}

/** "an Xbox controller" as a name of its own: "Xbox controller". */
function bareName(name: string): string {
  return name.replace(/^an? /, "");
}
