import "@/styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { lastPadId } from "../controller/use-controller.ts";
import { loadSettings } from "../shared/settings.ts";
import { OptionsApp } from "./App.tsx";

const rootEl = document.getElementById("root");
if (rootEl) {
  const [settings, lastId] = await Promise.all([loadSettings(), lastPadId()]);
  createRoot(rootEl).render(
    <StrictMode>
      <OptionsApp initial={settings} lastId={lastId} />
    </StrictMode>,
  );
}
