import { type ReactNode } from "react";

import { Glyph } from "../controller/Glyph.tsx";
import { PadDrawing } from "../controller/PadDrawing.tsx";
import { type Controller } from "../controller/use-controller.ts";
import { type GlyphName } from "../pad/glyphs.ts";
import { type Settings } from "../shared/settings.ts";

/** What every step that runs on the real thing needs to know. */
export interface Setup {
  settings: Settings;
  controller: Controller;
}

/** A button named in a sentence. */
export function Key({ name, controller }: { name: GlyphName; controller: Controller }) {
  const { family, swapped } = controller;
  return (
    <span className="key">
      <Glyph name={name} family={family} swapped={swapped} className="h-[1.25em]" />
    </span>
  );
}

interface StageProps {
  controller: Controller;
  title: ReactNode;
  why: ReactNode;
  /** The button the title asks for. */
  point?: GlyphName | undefined;
  /** There is nothing to show but the controller, so it takes the middle. */
  isHero?: boolean;
  /** Something else needs the room. */
  isPlain?: boolean;
  children?: ReactNode;
}

/** One thing to do, said large, with the person's own controller pointing out the button. */
export function Stage({
  controller,
  title,
  why,
  point,
  isHero = false,
  isPlain = false,
  children,
}: StageProps) {
  const { pad, family, swapped } = controller;
  const words = (
    <div aria-live="polite">
      <h1 className="title">{title}</h1>
      <p className="why">{why}</p>
    </div>
  );
  const drawing = (className: string) => (
    <PadDrawing family={family} pad={pad} swapped={swapped} point={point} className={className} />
  );
  return isHero ? (
    <section className="centered">
      {words}
      {!isPlain && drawing("hero")}
      {children}
    </section>
  ) : (
    <section className="stage">
      <div className="flex items-center justify-between gap-10">
        {words}
        {drawing("w-48 flex-none max-md:hidden")}
      </div>
      {children}
    </section>
  );
}
