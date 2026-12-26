import "@/styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { loadSettings } from "../shared/settings.ts";
import { OptionsApp } from "./App.tsx";

const rootEl = document.getElementById("root");
if (rootEl) {
  const settings = await loadSettings();
  createRoot(rootEl).render(
    <StrictMode>
      <OptionsApp initial={settings} />
    </StrictMode>,
  );
}
