import "@/styles.css";
import "./welcome.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { hasSiteAccess } from "../controller/site-access.ts";
import { lastPadId } from "../controller/use-controller.ts";
import { loadSettings } from "../shared/settings.ts";
import { WelcomeApp } from "./App.tsx";
import { findPlace } from "./place.ts";

const rootEl = document.getElementById("root");
if (rootEl) {
  const [settings, place, padId, hasAccess] = await Promise.all([
    loadSettings(),
    findPlace(),
    lastPadId(),
    hasSiteAccess(),
  ]);
  createRoot(rootEl).render(
    <StrictMode>
      <WelcomeApp initial={settings} place={place} lastId={padId} hasAccess={hasAccess} />
    </StrictMode>,
  );
}
