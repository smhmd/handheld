import { type GlyphName, glyphLabel, type PadFamily, physicalButton } from "./glyphs.ts";

/** Draws buttons the way they look on the pad, so a prompt is recognised rather than read. */

const SVG = "http://www.w3.org/2000/svg";
const BODY = "#15171c";
const EDGE = "#6b7280";
const INK = "#f5f7fa";

type Attributes = Record<string, string | number>;

// Built node by node: some sites forbid parsing markup from strings.
function svg(tag: string, attributes: Attributes, ...children: (Node | string)[]): SVGElement {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
  element.append(...children);
  return element;
}

function letters(text: string, x: number, y: number, size: number, fill = INK): SVGElement {
  return svg(
    "text",
    {
      x,
      y,
      fill,
      "font-size": size,
      "font-weight": 800,
      "font-family": "system-ui, sans-serif",
      "text-anchor": "middle",
      "dominant-baseline": "central",
    },
    text,
  );
}

function strokes(d: string, color = INK, width = 2.4): SVGElement {
  return svg("path", {
    d,
    fill: "none",
    stroke: color,
    "stroke-width": width,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  });
}

function disc(edge = EDGE): SVGElement {
  return svg("circle", { cx: 16, cy: 16, r: 14.5, fill: BODY, stroke: edge, "stroke-width": 1.5 });
}

function shell(d: string): SVGElement {
  return svg("path", { d, fill: "#2a2e37", stroke: EDGE, "stroke-width": 1.5 });
}

const FACE: Record<PadFamily, Partial<Record<GlyphName, string>>> = {
  xbox: { a: "#6cc644", b: "#f0484e", x: "#3f9cf5", y: "#f7c52b" },
  playstation: { a: "#8fb4ff", b: "#ff7f86", x: "#f29bdc", y: "#5fd6b4" },
  nintendo: {},
};

const PLAYSTATION_SHAPES: Partial<Record<GlyphName, string>> = {
  a: "M10.5 10.5 21.5 21.5M21.5 10.5 10.5 21.5",
  b: "M16 9.2a6.8 6.8 0 1 0 .01 0Z",
  x: "M10.3 10.3H21.7V21.7H10.3Z",
  y: "M16 8.6 23 20.6H9Z",
};

const SYMBOLS: Record<PadFamily, Record<"view" | "menu", string>> = {
  xbox: {
    view: "M9.5 9.5H18.5V16.5H9.5ZM13.5 16.7V22.5H22.5V14H18.7",
    menu: "M10 11.2H22M10 16H22M10 20.8H22",
  },
  playstation: {
    view: "M10.5 11 12.5 15M16 9.5V14.3M21.5 11 19.5 15",
    menu: "M11 12H21M11 16H21M11 20H21",
  },
  nintendo: { view: "M10 16H22", menu: "M10 16H22M16 10V22" },
};

const ARMS: Partial<Record<GlyphName, string>> = {
  up: "M12 3.5H20V12H12Z",
  down: "M12 20H20V28.5H12Z",
  left: "M3.5 12H12V20H3.5Z",
  right: "M20 12H28.5V20H20Z",
};

function draw(
  name: GlyphName,
  family: PadFamily,
  label: string,
): { width: number; parts: SVGElement[] } {
  const round = (...parts: SVGElement[]) => ({ width: 32, parts });
  switch (name) {
    case "a":
    case "b":
    case "x":
    case "y": {
      const color = FACE[family][name] ?? INK;
      const shape = family === "playstation" ? PLAYSTATION_SHAPES[name] : undefined;
      return round(disc(), shape ? strokes(shape, color) : letters(label, 16, 16.5, 18, color));
    }
    case "lb":
      return {
        width: 42,
        parts: [
          shell("M3 25V18Q3 8 14 8H37Q39 8 39 10V25Q39 27 37 27H5Q3 27 3 25Z"),
          letters(label, 22, 18, 13),
        ],
      };
    case "rb":
      return {
        width: 42,
        parts: [
          shell("M39 25V18Q39 8 28 8H5Q3 8 3 10V25Q3 27 5 27H37Q39 27 39 25Z"),
          letters(label, 20, 18, 13),
        ],
      };
    case "lt":
      return {
        width: 34,
        parts: [
          shell("M4 27V16Q4 2.5 18 2.5H28Q30 2.5 30 4.5V27Q30 29.5 27.5 29.5H6.5Q4 29.5 4 27Z"),
          letters(label, 17.5, 18, 13),
        ],
      };
    case "rt":
      return {
        width: 34,
        parts: [
          shell("M30 27V16Q30 2.5 16 2.5H6Q4 2.5 4 4.5V27Q4 29.5 6.5 29.5H27.5Q30 29.5 30 27Z"),
          letters(label, 16.5, 18, 13),
        ],
      };
    case "view":
    case "menu":
      return round(disc(), strokes(SYMBOLS[family][name], INK, 1.9));
    case "ls":
    case "rs":
      return round(
        svg("circle", {
          cx: 16,
          cy: 16,
          r: 9.5,
          fill: "#2a2e37",
          stroke: EDGE,
          "stroke-width": 1.5,
        }),
        letters(name === "ls" ? "L" : "R", 16, 16.5, 11),
        strokes(
          "M13.8 4 16 1.8 18.2 4M13.8 28 16 30.2 18.2 28M4 13.8 1.8 16 4 18.2M28 13.8 30.2 16 28 18.2",
          INK,
          1.6,
        ),
      );
    case "l3":
    case "r3":
      // The stick seen from the front, with an arrow pushing it in.
      return round(
        svg("circle", { cx: 16, cy: 19, r: 11.5, fill: BODY, stroke: EDGE, "stroke-width": 1.5 }),
        svg("circle", { cx: 16, cy: 19, r: 8.5, fill: "#2a2e37" }),
        letters(label, 16, 19.5, 9.5),
        strokes("M12.8 1.8 16 5 19.2 1.8", INK, 2),
      );
    default: {
      const arm = ARMS[name];
      return round(
        shell(
          "M12 5Q12 3.5 13.5 3.5H18.5Q20 3.5 20 5V12H27Q28.5 12 28.5 13.5V18.5Q28.5 20 27 20H20V27Q20 28.5 18.5 28.5H13.5Q12 28.5 12 27V20H5Q3.5 20 3.5 18.5V13.5Q3.5 12 5 12H12Z",
        ),
        ...(arm ? [svg("path", { d: arm, fill: INK })] : []),
      );
    }
  }
}

export function glyphArt(name: GlyphName, family: PadFamily, swapped: boolean): SVGElement {
  const label = glyphLabel(name, family, swapped);
  const { width, parts } = draw(physicalButton(name, swapped), family, label);
  return svg(
    "svg",
    {
      viewBox: `0 0 ${width} 32`,
      class: "glyph",
      role: "img",
      "aria-label": label,
      style: `aspect-ratio: ${width} / 32`,
    },
    ...parts,
  );
}
