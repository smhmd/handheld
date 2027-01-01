/**
 * Icons cut from the same shapes as the controller: discs, bumpers and the D-pad cross, solid and
 * heavy. They stay one colour, so they never look like a button to press.
 */

type Shape =
  | { fill: string }
  /** A thick line. */
  | { line: string; width?: number }
  /** Removed from the shapes under it. */
  | { cut: string; width?: number };

const DISC = "M12 2.5a9.5 9.5 0 1 0 .01 0Z";
const PAD =
  "M7.2 5.5H16.8C20 5.5 21.6 8.2 22.3 13 22.8 16.6 21.7 18.8 19.8 18.8 17.9 18.8 17 17.2 15.6 15.4H8.4C7 17.2 6.1 18.8 4.2 18.8 2.3 18.8 1.2 16.6 1.7 13 2.4 8.2 4 5.5 7.2 5.5Z";

export const ICONS = {
  search: [
    { line: "M10.2 4.4a5.8 5.8 0 1 0 .01 0Z", width: 3.8 },
    { line: "M15.6 15.6 19.8 19.8", width: 4.6 },
  ],
  address: [
    { fill: DISC },
    { cut: "M2.5 12H21.5M12 2.5C7.6 7 7.6 17 12 21.5 16.4 17 16.4 7 12 2.5" },
  ],
  zoom: [
    { fill: "M10.4 2.6a7.8 7.8 0 1 0 .01 0Z" },
    { cut: "M10.4 7V13.8M7 10.4H13.8", width: 2.6 },
    { line: "M17 17 19.8 19.8", width: 4.4 },
  ],
  reload: [
    { line: "M18.4 13a6.6 6.6 0 1 1-2.2-5.8", width: 3.8 },
    { fill: "M21.4 2.6V11.2H12.8Z" },
  ],
  forward: [{ line: "M4.6 12H13", width: 4.6 }, { fill: "M12 4.2V19.8L21.4 12Z" }],
  pad: [
    { fill: PAD },
    { cut: "M8 8.4V12.8M5.8 10.6H10.2M15.4 9.4V9.41M17.6 11.8V11.81", width: 2 },
  ],
  settings: [
    { line: "M4 7H20M4 17H20", width: 3.4 },
    { cut: "M15.4 2.6a4.4 4.4 0 1 0 .01 0ZM8.6 12.6a4.4 4.4 0 1 0 .01 0Z", width: 1.6 },
    { fill: "M15.4 3.4a3.6 3.6 0 1 0 .01 0ZM8.6 13.4a3.6 3.6 0 1 0 .01 0Z" },
  ],
  shift: [{ fill: "M12 2.6 21.4 12.4H16.2V20.6H7.8V12.4H2.6Z" }],
  delete: [
    { fill: "M8.4 4.6H20Q22 4.6 22 6.6V17.4Q22 19.4 20 19.4H8.4L1.6 12Z" },
    { cut: "M11 9 17 15M17 9 11 15", width: 2.6 },
  ],
  space: [{ line: "M4 11V16.6H20V11", width: 3.8 }],
  enter: [{ line: "M19.6 5V12.4H10", width: 3.8 }, { fill: "M11.6 5.4V19.4L2.8 12.4Z" }],
  left: [{ line: "M15 5.5 9 12 15 18.5", width: 4 }],
  right: [{ line: "M9 5.5 15 12 9 18.5", width: 4 }],
  down: [{ line: "M5.5 9 12 15 18.5 9", width: 4 }],
  check: [{ line: "M5 12.6 10 17.4 19.2 6.8", width: 4.4 }],
  play: [{ fill: "M7 4.2V19.8L20 12Z" }],
  pause: [{ line: "M8 5.6V18.4M16 5.6V18.4", width: 4.6 }],
  captions: [
    { line: "M4.4 6.4H19.6V17.6H4.4Z", width: 3.2 },
    { line: "M8 13.6H11M13.4 13.6H16", width: 2.4 },
  ],
  sound: [
    { fill: "M3 9H7.4L13 4.2V19.8L7.4 15H3Z" },
    { line: "M16.4 8.4C18.4 10.4 18.4 13.6 16.4 15.6", width: 3 },
  ],
  speed: [
    { fill: DISC },
    { cut: "M12 13.4 16.2 8.6", width: 2.8 },
    { cut: "M6.6 14.2V14.21M8.2 9V9.01M17.4 14.2V14.21", width: 2.2 },
  ],
  float: [{ line: "M9.6 17.6H4V5.4H20V9", width: 3.2 }, { fill: "M12.8 12.6H21.4V19.4H12.8Z" }],
  buttons: [
    {
      fill: "M12 1.9a3.7 3.7 0 1 0 .01 0ZM12 14.7a3.7 3.7 0 1 0 .01 0ZM5.6 8.3a3.7 3.7 0 1 0 .01 0ZM18.4 8.3a3.7 3.7 0 1 0 .01 0Z",
    },
  ],
  vibration: [
    {
      fill: "M8.6 7.2H15.4C17.8 7.2 18.8 9.2 19.2 12.6 19.5 15.2 18.8 16.8 17.4 16.8 16 16.8 15.4 15.6 14.4 14.4H9.6C8.6 15.6 8 16.8 6.6 16.8 5.2 16.8 4.5 15.2 4.8 12.6 5.2 9.2 6.2 7.2 8.6 7.2Z",
    },
    { line: "M2 8.4Q.6 12 2 15.6M22 8.4Q23.4 12 22 15.6", width: 1.9 },
  ],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof ICONS;

export interface IconPath {
  d: string;
  fill: string;
  stroke: string;
  "stroke-width": number;
}

/** One path each, ready for either plain DOM or React. */
export function iconPaths(name: IconName): IconPath[] {
  const shapes: Shape[] = ICONS[name];
  return shapes.map((shape) => {
    if ("fill" in shape) {
      // A thin line of the same colour rounds the corners off.
      return { d: shape.fill, fill: "currentColor", stroke: "currentColor", "stroke-width": 1.2 };
    }
    return "cut" in shape
      ? {
          d: shape.cut,
          fill: "none",
          stroke: "var(--icon-ground)",
          "stroke-width": shape.width ?? 1.9,
        }
      : { d: shape.line, fill: "none", stroke: "currentColor", "stroke-width": shape.width ?? 3.8 };
  });
}

export function iconArt(name: IconName): SVGElement {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "art");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  for (const attributes of iconPaths(name)) {
    const path = document.createElementNS(namespace, "path");
    for (const [key, value] of Object.entries(attributes)) {
      path.setAttribute(key, String(value));
    }
    svg.append(path);
  }
  return svg;
}
