import "@/styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { ask } from "../shared/messages.ts";
import { loadSettings } from "../shared/settings.ts";
import { PopupApp } from "./App.tsx";

const rootEl = document.getElementById("root");
if (rootEl) {
  const [settings, [tab], initialLog] = await Promise.all([
    loadSettings(),
    chrome.tabs.query({ active: true, currentWindow: true }),
    DEV_LOGS ? ask("log-status", {}) : Promise.resolve(null),
  ]);
  const url = tab?.url && /^https?:/.test(tab.url) ? new URL(tab.url) : null;
  createRoot(rootEl).render(
    <StrictMode>
      <PopupApp
        initial={settings}
        host={url?.hostname ?? null}
        initialLog={initialLog ?? { recording: false, count: 0 }}
      />
    </StrictMode>,
  );
}
