import { useEffect, useState } from "react";

import { useHasBeenUsed } from "../controller/live-pad.ts";
import { useController } from "../controller/use-controller.ts";
import { useSettings } from "../options/use-settings.ts";
import { type Place } from "../shared/environment.ts";
import { type Settings } from "../shared/settings.ts";
import { startEngine } from "./engine.ts";
import { Found } from "./Found.tsx";
import { Help } from "./Help.tsx";
import { Hold } from "./Hold.tsx";
import { Press } from "./Press.tsx";
import { Ready } from "./Ready.tsx";
import { go, type Step, stepAfter, STEPS, useRoute } from "./route.ts";
import { Shelf } from "./Shelf.tsx";
import { Watch } from "./Watch.tsx";

export interface WelcomeAppProps {
  initial: Settings;
  place: Place;
  lastId: string;
  hasAccess: boolean;
}

export function WelcomeApp({ initial, place, lastId, hasAccess }: WelcomeAppProps) {
  const [settings, update] = useSettings(initial);
  const controller = useController(settings, lastId);
  const hasBeenUsed = useHasBeenUsed();
  const [needsHelp, setNeedsHelp] = useState(!place.hasGamepads);
  const { step: at, open } = useRoute();
  const step: Step = at === "press" && hasBeenUsed ? "found" : at;

  const isRunning = at !== "press";
  const padId = hasBeenUsed ? controller.id : null;
  useEffect(() => {
    if (isRunning) {
      void startEngine(padId);
    }
  }, [isRunning, padId]);

  const setup = { settings, controller };
  return (
    <div className="welcome">
      <header className="flex items-center justify-between gap-8 px-8 pt-6 max-md:px-5 max-md:pt-4">
        <p className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <img src="/favicon.svg" alt="" className="size-8" />
          Handheld
        </p>
        <Progress step={step} />
      </header>
      <main className="flex min-h-0 flex-1 flex-col px-8 max-md:px-5">
        {step === "press" &&
          (needsHelp ? (
            <Help place={place} onClose={() => setNeedsHelp(false)} />
          ) : (
            <Press onHelp={() => setNeedsHelp(true)} />
          ))}
        {step === "found" && (
          <Found
            controller={controller}
            place={place}
            onSymbols={(glyphs) => update({ glyphs })}
            onDone={() => go("move")}
          />
        )}
        {(step === "move" || step === "inside") && <Shelf {...setup} step={step} open={open} />}
        {step === "watch" && <Watch {...setup} />}
        {step === "hold" && <Hold {...setup} />}
        {step === "ready" && (
          <Ready {...setup} place={place} initialAccess={hasAccess} hasBeenUsed={hasBeenUsed} />
        )}
      </main>
      {/* On the left: the prompts are in the right corner. */}
      <footer className="flex min-h-20 items-center gap-7 px-8 text-slate-400 max-md:min-h-28 max-md:items-start max-md:px-5 max-md:pt-3">
        {step !== "ready" && (
          <>
            <button type="button" className="quiet" onClick={() => go(stepAfter(step))}>
              Skip this step
            </button>
            <button type="button" className="quiet" onClick={() => go("ready")}>
              Skip all
            </button>
          </>
        )}
      </footer>
    </div>
  );
}

function Progress({ step }: { step: Step }) {
  const at = STEPS.indexOf(step);
  return (
    <p className="flex gap-1.5" role="img" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
      {STEPS.map((name, index) => (
        <span
          key={name}
          className={`h-1 w-8 rounded-full transition-colors duration-500 max-md:w-5 ${
            index < at ? "bg-lit" : index === at ? "bg-white" : "bg-raised"
          }`}
        />
      ))}
    </p>
  );
}
