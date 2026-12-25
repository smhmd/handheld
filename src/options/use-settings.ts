import { useEffect, useState } from "react";

import { onSettingsChange, saveSettings, type Settings } from "../shared/settings.ts";

/** Settings that stay current when another tab, or the pad itself, changes them. */
export function useSettings(initial: Settings) {
  const [settings, setSettings] = useState(initial);
  useEffect(() => onSettingsChange(setSettings), []);
  const update = (change: Partial<Settings>) => {
    setSettings((current) => ({ ...current, ...change }));
    void saveSettings(change);
  };
  return [settings, update] as const;
}
