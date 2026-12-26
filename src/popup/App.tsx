import { useState } from "react";

import { type LogStatus } from "../shared/log.ts";
import { ask } from "../shared/messages.ts";

export interface PopupAppProps {
  initialLog?: LogStatus;
}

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

export function PopupApp({ initialLog }: PopupAppProps) {
  return (
    <main className="w-52 p-2">
      <h1 className="sr-only">Handheld</h1>
      <button type="button" className={row} onClick={() => void chrome.runtime.openOptionsPage()}>
        Settings
      </button>
      {import.meta.env.MODE !== "production" && initialLog && <LogControls initial={initialLog} />}
    </main>
  );
}
