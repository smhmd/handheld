import "@/styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { hasSiteAccess } from "../controller/site-access.ts";
import { lastPadId } from "../controller/use-controller.ts";
import { ask } from "../shared/messages.ts";
import { loadSettings } from "../shared/settings.ts";
import { PopupApp } from "./App.tsx";

const rootEl = document.getElementById("root");
if (rootEl) {
  const [initialLog, settings, lastId, hasAccess, [tab]] = await Promise.all([
    import.meta.env.MODE !== "production" ? ask("log-status", {}) : null,
    loadSettings(),
    lastPadId(),
    hasSiteAccess(),
    chrome.tabs.query({ active: true, currentWindow: true }),
  ]);
  createRoot(rootEl).render(
    <StrictMode>
      <PopupApp
        initial={settings}
        initialLog={initialLog ?? { recording: false, count: 0 }}
        lastId={lastId}
        hasAccess={hasAccess}
        url={tab?.url ?? ""}
      />
    </StrictMode>,
  );
}
