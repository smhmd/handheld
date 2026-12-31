import { useEffect, useState } from "react";

import { PadDrawing } from "../controller/PadDrawing.tsx";

/** By then, someone with a working controller has pressed something. */
const HELP_AFTER_MS = 6000;

export function Press({ onHelp }: { onHelp: () => void }) {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), HELP_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <section className="centered">
      <h1 className="title">Press any button on your controller</h1>
      <p className="why">Browsers hide controllers until you press something.</p>
      <PadDrawing family={null} pad={null} isWaiting className="hero" />
      <button
        type="button"
        className={`action transition-opacity duration-500 ${isSlow ? "" : "invisible opacity-0"}`}
        onClick={onHelp}
      >
        Nothing happening?
      </button>
    </section>
  );
}
