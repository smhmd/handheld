import { createRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

import { glyphArt } from "../pad/glyph-art.ts";
import { Controls } from "./Controls.tsx";
import { type Overlay, type OverlayKit } from "./kit.ts";
import { Launcher, type LauncherControls } from "./Launcher.tsx";
import { QuickMenu } from "./QuickMenu.tsx";

function show(container: HTMLElement, content: ReactNode): Overlay {
  const mount = document.createElement("div");
  container.append(mount);
  const root = createRoot(mount);
  // At once, so a button pressed right after opening already finds it.
  flushSync(() => root.render(content));
  return {
    close: () => {
      root.unmount();
      mount.remove();
    },
  };
}

const kit: OverlayKit = {
  glyph: glyphArt,
  menu: (container, spec) => show(container, <QuickMenu container={container} {...spec} />),
  controls: (container, spec) => show(container, <Controls {...spec} />),
  launcher: (container, spec) => {
    const controls = createRef<LauncherControls>();
    const overlay = show(
      container,
      <Launcher container={container} controls={controls} {...spec} />,
    );
    return {
      ...overlay,
      field: () => controls.current?.field() ?? null,
      refresh: () => controls.current?.refresh(),
      setTyping: (isTyping) => controls.current?.setTyping(isTyping),
    };
  },
};

globalThis.handheldOverlays = kit;
