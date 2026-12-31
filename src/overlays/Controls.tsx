import { Fragment, type KeyboardEvent, useEffect, useRef, useState } from "react";

import { type Meaning } from "../host/controls.ts";
import { type GlyphName } from "../pad/glyphs.ts";
import { type ControlsSpec } from "./kit.ts";

/** Something that can be chosen. Columns count across both groups: tap, hold, tap, hold. */
interface Cell {
  meaning: Meaning;
  column: number;
  row: number;
}

function cellsOf(groups: ControlsSpec["groups"]): Cell[] {
  return groups.flatMap((group, at) =>
    group.flatMap(({ tap, hold }, row) =>
      [tap, hold].flatMap((meaning, side) =>
        meaning?.deed ? [{ meaning, column: at * 2 + side, row }] : [],
      ),
    ),
  );
}

/** Always finds something: up and down go round, and sideways takes the nearest line there is. */
function next(cells: Cell[], from: Cell, key: string): Cell | undefined {
  if (key === "ArrowUp" || key === "ArrowDown") {
    const column = cells.filter((cell) => cell.column === from.column);
    return column.at((column.indexOf(from) + (key === "ArrowUp" ? -1 : 1)) % column.length);
  }
  const by = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
  const cost = (cell: Cell): number =>
    Math.abs(cell.column - from.column) * 100 + Math.abs(cell.row - from.row);
  return cells
    .filter((cell) => (cell.column - from.column) * by > 0)
    .toSorted((a, b) => cost(a) - cost(b))[0];
}

/** Every button with what tapping and holding it does. Choosing one does it. */
export function Controls({ title, groups, glyph, onChoose, onClose }: ControlsSpec) {
  const [cells] = useState(() => cellsOf(groups));
  const [active, setActive] = useState(cells[0]);
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (active) {
      activeRef.current?.focus();
    }
  }, [active]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (active) {
        onChoose(active.meaning);
      }
    } else if (event.key.startsWith("Arrow")) {
      event.preventDefault();
      setActive((current) => (current && next(cells, current, event.key)) ?? current);
    }
  };

  const draw = (meaning: Meaning | null, how: "Tap" | "Hold") => {
    if (!meaning) {
      return <div />;
    }
    const cell = cells.find((candidate) => candidate.meaning === meaning);
    if (!cell) {
      return <div className="does">{meaning.label}</div>;
    }
    const isActive = cell === active;
    return (
      <div
        ref={isActive ? activeRef : undefined}
        role="menuitem"
        aria-label={`${how}: ${meaning.label}`}
        tabIndex={isActive ? 0 : -1}
        data-highlighted={isActive ? "" : undefined}
        className="does item"
        onMouseEnter={() => setActive(cell)}
        onClick={() => onChoose(meaning)}
      >
        <span className="label">{meaning.label}</span>
      </div>
    );
  };

  return (
    <div className="controls" role="menu" aria-label="Controls" tabIndex={-1} onKeyDown={onKeyDown}>
      <h2>{title}</h2>
      <div className="control-groups">
        {groups.map((group) => {
          const hasHolds = group.some(({ hold }) => hold !== null);
          return (
            <div
              key={group[0]?.glyphs.join()}
              className={hasHolds ? "control-group with-holds" : "control-group"}
            >
              <div />
              <div className="how">Tap</div>
              {hasHolds && <div className="how">Hold</div>}
              {group.map(({ glyphs, isTogether, tap, hold }) => (
                <Fragment key={glyphs.join()}>
                  <div className="which">
                    {glyphs.map((name, at) => (
                      <Fragment key={name}>
                        {isTogether && at > 0 && "+"}
                        <Glyph name={name} draw={glyph} />
                      </Fragment>
                    ))}
                  </div>
                  {draw(tap, "Tap")}
                  {hasHolds && draw(hold, "Hold")}
                </Fragment>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Glyph({ name, draw }: { name: GlyphName; draw: ControlsSpec["glyph"] }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => ref.current?.replaceChildren(draw(name)), [name, draw]);
  return <span ref={ref} />;
}
