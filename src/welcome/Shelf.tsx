import { type MouseEvent, useState } from "react";

import { go } from "./route.ts";
import { Dunes, Lighthouse, Peaks, Pines } from "./scenes.tsx";
import { Key, type Setup, Stage } from "./Stage.tsx";
import { buttonFor, useAfter } from "./steps.ts";

const SCENES = [
  { id: "dunes", name: "Dunes", Picture: Dunes },
  { id: "pines", name: "Pines", Picture: Pines },
  { id: "lighthouse", name: "Lighthouse", Picture: Lighthouse },
  { id: "peaks", name: "Peaks", Picture: Peaks },
];
const MARKED = "lighthouse";
const MARKS = [
  ["Save", "Saved"],
  ["Like", "Liked"],
] as const;
/** Long enough to read that it worked, and for focus to be back on the card. */
const PRAISE_MS = 1500;
const STEP_OUT_MS = 600;
const toInside = (): void => go("inside");
const toWatch = (): void => go("watch");

interface ShelfProps extends Setup {
  step: "move" | "inside";
  open: string | null;
}

/** Steps three and four share one shelf, so that focus stays where it is from one to the next. */
export function Shelf({ settings, controller, step, open }: ShelfProps) {
  const [focused, setFocused] = useState<string | null>(null);
  const [isInside, setIsInside] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [marks, setMarks] = useState<readonly string[]>([]);
  const [wasInside, setWasInside] = useState(false);

  const isBack = step === "move" && open === null && hasOpened;
  const isOut = step === "inside" && wasInside && !isInside;
  useAfter(isBack, PRAISE_MS, toInside);
  useAfter(isOut, STEP_OUT_MS, toWatch);

  const { taps } = settings;
  const select = buttonFor(taps, "activate", "a");
  const back = buttonFor(taps, "back", "b");
  const look = buttonFor(taps, "look-inside", "x");
  const key = (name: Parameters<typeof Key>[0]["name"]) => (
    <Key name={name} controller={controller} />
  );

  const scene = SCENES.find(({ id }) => id === open);
  if (scene) {
    return (
      <Stage
        controller={controller}
        title={<>Press {key(back)} to go back</>}
        why="It always takes you back one step, wherever you are."
        point={back}
      >
        <figure className="opened">
          <scene.Picture />
          <figcaption>
            <button type="button" className="action" onClick={() => history.back()}>
              Back
            </button>
          </figcaption>
        </figure>
      </Stage>
    );
  }

  const onOpen = (event: MouseEvent, id: string): void => {
    event.preventDefault();
    setHasOpened(true);
    setFocused(id);
    go("move", id);
  };

  const [title, why, point] =
    step === "inside"
      ? isInside
        ? ([
            <>Press {key(back)} to go back to the picture</>,
            <>Or use {key(select)} on the button you are on.</>,
            back,
          ] as const)
        : ([
            <>Press {key(look)} for more options</>,
            "Every picture has small buttons of its own. This takes you to them.",
            look,
          ] as const)
      : isBack
        ? (["That's it", "Going back works like this on every page.", undefined] as const)
        : focused === MARKED
          ? ([
              <>Press {key(select)} to open it</>,
              "On any page, it does what a click does.",
              select,
            ] as const)
          : ([
              "Move to the lighthouse",
              <>
                {key("dpad")} and {key("ls")} do the same thing.
              </>,
              "dpad",
            ] as const);

  return (
    <Stage controller={controller} title={title} why={why} point={point}>
      <ul className={`shelf ${step === "move" && !hasOpened ? "searching" : ""}`}>
        {SCENES.map(({ id, name, Picture }) => (
          <li key={id} className={`card ${id === MARKED ? "marked" : ""}`}>
            <a
              href={`#move/${id}`}
              onClick={(event) => onOpen(event, id)}
              onFocus={() => {
                setFocused(id);
                setIsInside(false);
              }}
            >
              <Picture />
              <span>{name}</span>
            </a>
            <p>
              {MARKS.map(([mark, marked]) => {
                const own = `${mark} ${id}`;
                const isOn = marks.includes(own);
                return (
                  <button
                    key={mark}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() =>
                      setMarks(isOn ? marks.filter((one) => one !== own) : [...marks, own])
                    }
                    onFocus={() => {
                      setIsInside(true);
                      setWasInside(step === "inside");
                    }}
                  >
                    {isOn ? marked : mark}
                  </button>
                );
              })}
            </p>
          </li>
        ))}
      </ul>
    </Stage>
  );
}
