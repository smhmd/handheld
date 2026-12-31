import { useEffect, useState } from "react";

import { HOST_TAG } from "../agent/dom.ts";
import { useRelease } from "../controller/live-pad.ts";
import { physicalButton } from "../pad/glyphs.ts";
import { go } from "./route.ts";
import { Key, type Setup, Stage } from "./Stage.tsx";
import { buttonFor } from "./steps.ts";

/** Shorter than the shortest hold, longer than a tap. */
const TAP_MS = 400;

/** Handheld's own menus take the page's focus while they are open. */
const isMenuOpen = (): boolean => document.activeElement?.localName === HOST_TAG;

export function Hold({ settings, controller }: Setup) {
  const { swapped } = controller;
  const button = buttonFor(settings.holds, "launcher", "y");
  const back = buttonFor(settings.taps, "back", "b");
  const [last, setLast] = useState<"none" | "tap" | "hold">("none");
  const [isOpen, setIsOpen] = useState(false);

  useRelease((released, ms) => {
    if (released === physicalButton(button, swapped)) {
      setLast(ms > TAP_MS ? "hold" : "tap");
    }
  });
  useEffect(() => {
    // The focus has moved only after the event.
    const check = (): void => void setTimeout(() => setIsOpen(isMenuOpen()));
    for (const type of ["focusin", "focusout"]) {
      document.addEventListener(type, check);
    }
    return () => {
      for (const type of ["focusin", "focusout"]) {
        document.removeEventListener(type, check);
      }
    };
  }, []);

  const [wasOpen, setWasOpen] = useState(false);
  if (isOpen && !wasOpen) {
    setWasOpen(true);
  }
  const isDone = wasOpen && !isOpen && last === "hold";
  useEffect(() => {
    if (isDone) {
      go("ready");
    }
  }, [isDone]);

  const key = (name: Parameters<typeof Key>[0]["name"]) => (
    <Key name={name} controller={controller} />
  );
  return (
    <Stage
      controller={controller}
      title={<>Hold {key(button)} until the ring is full</>}
      why={
        last === "tap" ? (
          <>That was a tap. Close what opened with {key(back)}, then keep the button down.</>
        ) : (
          "A tap acts on the page. Holding acts on the browser: this one opens your tabs and the address bar."
        )
      }
      point={button}
      isHero
    />
  );
}
