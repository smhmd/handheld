import { useEffect, useRef, useState } from "react";

import { BUTTONS, type Button } from "../pad/buttons.ts";
import { type PadFamily } from "../pad/glyphs.ts";
import { Glyph } from "./Glyph.tsx";

/** Where each button sits on the drawing, in percent. */
const PLACES: Record<Button, [x: number, y: number]> = {
  lt: [25, 7],
  rt: [75, 7],
  lb: [25, 21],
  rb: [75, 21],
  view: [44.5, 41],
  menu: [55, 41],
  l3: [26, 41],
  r3: [61.5, 64],
  up: [38.5, 65],
  down: [38.5, 65],
  left: [38.5, 65],
  right: [38.5, 65],
  y: [74, 31],
  x: [65.8, 42.5],
  b: [82.2, 42.5],
  a: [74, 54],
};

const SIZES: Partial<Record<Button, string>> = {
  view: "h-8",
  menu: "h-8",
  l3: "h-16",
  r3: "h-16",
  up: "h-16",
  down: "h-16",
  left: "h-16",
  right: "h-16",
};

const BODY =
  "M112 80C150 68 250 68 288 80 336 86 362 128 378 200 390 258 376 296 342 296 310 296 298 262 272 240H128C102 262 90 296 58 296 24 296 10 258 22 200 38 128 64 86 112 80Z";

interface LivePadProps {
  family: PadFamily;
  deadzone: number;
}

/** The controller as it is right now: what is pressed, and where the sticks are. */
export function LivePad({ family, deadzone }: LivePadProps) {
  const [name, setName] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const pad = navigator.getGamepads().find((candidate) => candidate !== null);
      setName(pad?.id ?? null);
      for (const [index, button] of BUTTONS.entries()) {
        const element = root.current?.querySelector<HTMLElement>(`[data-button="${button}"]`);
        const pressed = pad?.buttons[index]?.value ?? 0;
        element?.style.setProperty("--pressed", String(pressed));
      }
      for (const [stick, offset] of [
        ["l3", 0],
        ["r3", 2],
      ] as const) {
        const element = root.current?.querySelector<HTMLElement>(`[data-button="${stick}"]`);
        const x = pad?.axes[offset] ?? 0;
        const y = pad?.axes[offset + 1] ?? 0;
        element?.style.setProperty("translate", `${x * 14}px ${y * 14}px`);
        element?.toggleAttribute("data-moving", Math.hypot(x, y) > deadzone);
      }
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [deadzone]);

  return (
    <div className="mb-8 rounded-2xl bg-panel p-5">
      <div ref={root} className="relative mx-auto aspect-[4/3] w-full max-w-md" aria-hidden="true">
        <svg viewBox="0 0 400 300" className="absolute inset-0 size-full">
          <path d={BODY} className="fill-raised" />
        </svg>
        {BUTTONS.map((button) => (
          <div
            key={button}
            data-button={button}
            className="live-button absolute"
            style={{ left: `${PLACES[button][0]}%`, top: `${PLACES[button][1]}%` }}
          >
            <Glyph name={button} family={family} className={SIZES[button] ?? "h-11"} />
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm text-slate-400">
        {name === null
          ? "Press a button on your controller to see it here."
          : name.replace(/\s*\(.*\)/, "")}
      </p>
    </div>
  );
}
