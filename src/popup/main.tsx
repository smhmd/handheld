import "@/styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { ask } from "../shared/messages.ts";
import { PopupApp } from "./App.tsx";

const rootEl = document.getElementById("root");
if (rootEl) {
  const initialLog = import.meta.env.MODE !== "production" ? await ask("log-status", {}) : null;
  createRoot(rootEl).render(
    <StrictMode>
      <PopupApp initialLog={initialLog ?? { recording: false, count: 0 }} />
    </StrictMode>,
  );
}
