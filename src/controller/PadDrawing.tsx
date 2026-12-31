import { useId } from "react";

import { glyphArt } from "../pad/glyph-art.ts";
import { type GlyphName, glyphLabel, type PadFamily, physicalButton } from "../pad/glyphs.ts";
import { type LivePad } from "./live-pad.ts";
import { type PadShape, type Point, SHAPES } from "./shapes.ts";

interface PadDrawingProps {
  /** Null before anything is known about it: buttons without symbols. */
  family: PadFamily | null;
  pad: LivePad | null;
  /** One to point out, by what it does rather than where it is. */
  point?: GlyphName | undefined;
  swapped?: boolean;
  /** From 0 to 1. Shows where the sticks are exactly, and where they begin to count. */
  deadzone?: number;
  /** Nobody has pressed anything yet. */
  isWaiting?: boolean;
  className?: string;
}

const FACES = [
  ["a", 0, 1],
  ["b", 1, 0],
  ["x", -1, 0],
  ["y", 0, -1],
] as const;

const ARROWS = ["up", "right", "down", "left"] as const;

/** The person's own controller, showing what they do with it. */
export function PadDrawing({
  family,
  pad,
  point,
  swapped = false,
  deadzone,
  isWaiting = false,
  className = "",
}: PadDrawingProps) {
  const shape = SHAPES[family ?? "xbox"];
  const pointed = point && physicalButton(point, swapped);
  const isHeld = (name: GlyphName): boolean => pad?.held.some((held) => held === name) ?? false;
  const state = (name: GlyphName) => ({
    isHeld: isHeld(name),
    isPointed: pointed === name,
  });
  return (
    <svg
      viewBox="10 10 620 382"
      className={`pad-drawing ${isWaiting ? "waiting" : ""} ${className}`}
      aria-hidden="true"
    >
      <Shoulder shape={shape} family={family} side="l" fill={pad?.lt ?? 0} state={state} />
      <Shoulder shape={shape} family={family} side="r" fill={pad?.rt ?? 0} state={state} />
      <path d={shape.body} className="body" />
      {shape.details.map((d) => (
        <path key={d} d={d} className="detail" />
      ))}
      <Stick
        at={shape.left}
        radius={shape.stick}
        tilt={pad?.left}
        deadzone={deadzone}
        isPointed={pointed === "ls"}
        isHeld={isHeld("l3")}
      />
      <Stick
        at={shape.right}
        radius={shape.stick}
        tilt={pad?.right}
        deadzone={deadzone}
        isPointed={pointed === "rs"}
        isHeld={isHeld("r3")}
      />
      <Dpad shape={shape} family={family} state={state} />
      {FACES.map(([name, x, y]) => (
        <Disc
          key={name}
          name={name}
          family={family}
          at={{
            x: shape.face.x + x * shape.face.gap,
            y: shape.face.y + y * shape.face.gap,
          }}
          size={shape.face.size}
          {...state(name)}
        />
      ))}
      <Disc name="view" family={family} at={shape.view} size={26} {...state("view")} />
      <Disc name="menu" family={family} at={shape.menu} size={26} {...state("menu")} />
    </svg>
  );
}

interface State {
  isHeld: boolean;
  isPointed: boolean;
}

const stateClass = ({ isHeld, isPointed }: State): string =>
  `${isHeld ? "held" : ""} ${isPointed ? "pointed" : ""}`;

interface ArtProps {
  name: GlyphName;
  family: PadFamily;
  at: Point;
  size: number;
}

/** A button's own picture, placed inside the drawing. */
function Art({ name, family, at, size }: ArtProps) {
  return (
    <g
      ref={(element) => {
        const art = glyphArt(name, family, false);
        art.setAttribute("x", String(at.x - size / 2));
        art.setAttribute("y", String(at.y - size / 2));
        art.setAttribute("width", String(size));
        art.setAttribute("height", String(size));
        element?.replaceChildren(art);
      }}
    />
  );
}

function Disc({
  name,
  family,
  at,
  size,
  ...state
}: Omit<ArtProps, "family"> & { family: PadFamily | null } & State) {
  return (
    <g className={`part ${name} ${stateClass(state)}`}>
      <circle className="halo" cx={at.x} cy={at.y} r={size / 2 + 5} />
      {family ? (
        <Art name={name} family={family} at={at} size={size} />
      ) : (
        <circle className="blank" cx={at.x} cy={at.y} r={size * 0.44} />
      )}
    </g>
  );
}

/** How far the cap moves, as a share of the way to the edge. */
const CAP_TRAVEL = 0.42;

interface StickProps extends State {
  at: Point;
  radius: number;
  tilt: Point | undefined;
  deadzone: number | undefined;
}

function Stick({ at, radius, tilt, deadzone, ...state }: StickProps) {
  const x = (tilt?.x ?? 0) * radius;
  const y = (tilt?.y ?? 0) * radius;
  const isTilted = Math.hypot(tilt?.x ?? 0, tilt?.y ?? 0) > (deadzone ?? 0.18);
  return (
    <g
      className={`part stick ${isTilted ? "tilted" : ""} ${stateClass(state)}`}
      transform={`translate(${at.x} ${at.y})`}
    >
      <circle className="halo" r={radius + 6} />
      <circle className="well" r={radius} />
      {deadzone === undefined ? (
        <g transform={`translate(${x * CAP_TRAVEL} ${y * CAP_TRAVEL})`}>
          <circle className="cap" r={radius * 0.74} />
          <circle className="dish" r={radius * 0.5} />
        </g>
      ) : (
        // To scale: the edge of the well is as far as the stick goes.
        <>
          <circle className="deadzone" r={radius * deadzone} />
          <circle className="dot" cx={x} cy={y} r={3.5} />
        </>
      )}
    </g>
  );
}

function cross({ x, y, size }: PadShape["dpad"]): string {
  const arm = size / 2;
  const half = size * 0.165;
  const r = size * 0.06;
  // One arm, then the same again a quarter turn on.
  const corner = (ax: number, ay: number, bx: number, by: number): string =>
    `Q${x + ax} ${y + ay} ${x + bx} ${y + by}`;
  return [
    `M${x - half} ${y - arm + r}`,
    corner(-half, -arm, -half + r, -arm),
    `H${x + half - r}`,
    corner(half, -arm, half, -arm + r),
    `V${y - half}H${x + arm - r}`,
    corner(arm, -half, arm, -half + r),
    `V${y + half - r}`,
    corner(arm, half, arm - r, half),
    `H${x + half}V${y + arm - r}`,
    corner(half, arm, half - r, arm),
    `H${x - half + r}`,
    corner(-half, arm, -half, arm - r),
    `V${y + half}H${x - arm + r}`,
    corner(-arm, half, -arm, half - r),
    `V${y - half + r}`,
    corner(-arm, -half, -arm + r, -half),
    `H${x - half}Z`,
  ].join("");
}

function Dpad({
  shape: { dpad },
  family,
  state,
}: {
  shape: PadShape;
  family: PadFamily | null;
  state: (name: GlyphName) => State;
}) {
  const clip = useId();
  const { x, y, size } = dpad;
  const arm = size / 2;
  const half = size * 0.165;
  // Sony's four are separate buttons.
  const isSplit = family === "playstation";
  return (
    <g className={`part dpad ${stateClass(state("dpad"))}`}>
      <circle className="halo" cx={x} cy={y} r={arm + 6} />
      <clipPath id={clip}>
        <path d={cross(dpad)} />
      </clipPath>
      <path d={cross(dpad)} className="cross" />
      <g clipPath={`url(#${clip})`}>
        {ARROWS.map((name, turn) => (
          <path
            key={name}
            className={`arm ${stateClass(state(name))}`}
            transform={`rotate(${turn * 90} ${x} ${y})`}
            d={`M${x - half} ${y - arm}h${half * 2}v${arm - half}L${x} ${y}L${x - half} ${y - half}Z`}
          />
        ))}
      </g>
      {isSplit && (
        <path
          className="split"
          d={`M${x - half - 1} ${y - half - 1}L${x + half + 1} ${y + half + 1}M${x + half + 1} ${y - half - 1}L${x - half - 1} ${y + half + 1}`}
        />
      )}
      {ARROWS.map((name, turn) => (
        <path
          key={name}
          className="arrow"
          transform={`rotate(${turn * 90} ${x} ${y})`}
          d={`M${x - size * 0.05} ${y - arm * 0.66}L${x} ${y - arm * 0.78}L${x + size * 0.05} ${y - arm * 0.66}`}
        />
      ))}
    </g>
  );
}

/** A bumper with the trigger behind it, which fills up from below as it is pulled. */
function Shoulder({
  shape,
  family,
  side,
  fill,
  state,
}: {
  shape: PadShape;
  family: PadFamily | null;
  side: "l" | "r";
  fill: number;
  state: (name: GlyphName) => State;
}) {
  const clip = useId();
  const { bumper, trigger, triggerBox, bumperLabel, triggerLabel } = shape;
  const mirror = side === "r" ? "matrix(-1 0 0 1 640 0)" : undefined;
  const at = (x: number): number => (side === "r" ? 640 - x : x);
  const [bumperName, triggerName] =
    side === "l" ? (["lb", "lt"] as const) : (["rb", "rt"] as const);
  const label = (name: GlyphName): string => (family ? glyphLabel(name, family, false) : "");
  return (
    <>
      <g className={`part trigger ${stateClass({ ...state(triggerName), isHeld: fill > 0.5 })}`}>
        <g transform={mirror}>
          <clipPath id={clip}>
            <path d={trigger} />
          </clipPath>
          <path d={trigger} className="surface" />
          <rect
            className="fill"
            clipPath={`url(#${clip})`}
            x={triggerBox.x}
            width={triggerBox.width}
            y={triggerBox.y + triggerBox.height * (1 - fill)}
            height={triggerBox.height * fill}
          />
        </g>
        <text x={at(triggerLabel.x)} y={triggerLabel.y}>
          {label(triggerName)}
        </text>
      </g>
      <g className={`part bumper ${stateClass(state(bumperName))}`}>
        <path d={bumper} className="surface" transform={mirror} />
        <text x={at(bumperLabel.x)} y={bumperLabel.y}>
          {label(bumperName)}
        </text>
      </g>
    </>
  );
}
