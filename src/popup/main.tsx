import "@/styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { PopupApp } from "./App.tsx";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <PopupApp />
    </StrictMode>,
  );
}
