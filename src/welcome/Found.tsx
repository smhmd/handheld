import { useRelease } from "../controller/live-pad.ts";
import { PadDrawing } from "../controller/PadDrawing.tsx";
import { type Controller, controllerName } from "../controller/use-controller.ts";
import { type PadFamily, physicalButton } from "../pad/glyphs.ts";
import { noteFor, type Place } from "../shared/environment.ts";
import { Key } from "./Stage.tsx";

const FAMILIES: PadFamily[] = ["xbox", "playstation", "nintendo", "steamdeck"];

interface FoundProps {
  controller: Controller;
  place: Place;
  onSymbols: (family: PadFamily) => void;
  onDone: () => void;
}

/** Handheld is not running yet, so the buttons can all be tried. Two of them do something. */
export function Found({ controller, place, onSymbols, onDone }: FoundProps) {
  const { pad, id, family, swapped } = controller;
  const changeSymbols = (): void => {
    const next = FAMILIES[(FAMILIES.indexOf(family) + 1) % FAMILIES.length];
    if (next) {
      onSymbols(next);
    }
  };
  useRelease((button) => {
    if (button === physicalButton("a", swapped)) {
      onDone();
    } else if (button === "view") {
      changeSymbols();
    }
  });
  const note = pad && noteFor(place, pad);
  return (
    <section className="centered">
      <h1 className="title">Got it: {controllerName(id)}</h1>
      <p className="why">Press the buttons and move the sticks to see them light up.</p>
      <PadDrawing family={family} pad={pad} className="hero" />
      {note && <p className="note">{note}</p>}
      <p className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" className="action primary" onClick={onDone}>
          <Key name="a" controller={controller} />
          Continue
        </button>
        <button type="button" className="action" onClick={changeSymbols}>
          <Key name="view" controller={controller} />
          Different symbols
        </button>
      </p>
    </section>
  );
}
