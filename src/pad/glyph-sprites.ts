// Generated from src/pad/sprites/*.svg by scripts/compile-glyphs.ts — do not edit by hand.
import { type GlyphName, type PadFamily } from "./glyphs.ts";

export type SvgNode =
  | string
  | {
      readonly tag: string;
      readonly attrs: Readonly<Record<string, string>>;
      readonly children?: readonly SvgNode[];
    };

export interface GlyphSymbol {
  readonly viewBox: string;
  readonly width: number;
  readonly height: number;
  readonly children: readonly SvgNode[];
}

export interface FamilySprite {
  readonly defs: readonly SvgNode[];
  readonly symbols: Readonly<Record<GlyphName, GlyphSymbol>>;
}

export const GLYPH_SPRITES: Readonly<Record<PadFamily, FamilySprite>> = {
  xbox: {
    defs: [
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-xb-lit-up",
          x1: "0",
          y1: "0",
          x2: "0",
          y2: "1",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-xb-lit-down",
          x1: "0",
          y1: "1",
          x2: "0",
          y2: "0",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-xb-lit-left",
          x1: "0",
          y1: "0",
          x2: "1",
          y2: "0",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-xb-lit-right",
          x1: "1",
          y1: "0",
          x2: "0",
          y2: "0",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
    ],
    symbols: {
      a: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.4 23.4 18 12.6 22.6 23.4M15.2 19.7H20.8",
              fill: "none",
              stroke: "#8ed637",
              "stroke-width": "2.5",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      b: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.4 12.6V23.4H19C21 23.4 22.2 22.3 22.2 20.5C22.2 18.8 21.1 17.9 19.1 17.9H14.4M18.8 17.9C20.5 17.9 21.6 16.9 21.6 15.2C21.6 13.6 20.5 12.6 18.7 12.6H14.4",
              fill: "none",
              stroke: "#e64848",
              "stroke-width": "2.4",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      x: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.8 12.8 22.2 23.2M22.2 12.8 13.8 23.2",
              fill: "none",
              stroke: "#3f9cf5",
              "stroke-width": "2.5",
              "stroke-linecap": "round",
            },
          },
        ],
      },
      y: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.4 12.6 18 18.2 22.6 12.6M18 18.2V23.4",
              fill: "none",
              stroke: "#f5c430",
              "stroke-width": "2.5",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      dpad: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#2a2a2a",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 4.5Q13 3.2 14.3 3.2H21.7Q23 3.2 23 4.5V13H31.5Q32.8 13 32.8 14.3V21.7Q32.8 23 31.5 23H23V31.5Q23 32.8 21.7 32.8H14.3Q13 32.8 13 31.5V23H4.5Q3.2 23 3.2 21.7V14.3Q3.2 13 4.5 13H13Z",
              fill: "#333333",
              stroke: "#1c1c1c",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.5 5.4Q14.5 4.8 15.2 4.8H20.8Q21.5 4.8 21.5 5.4V14.5H30.6Q31.2 14.5 31.2 15.2V20.8Q31.2 21.5 30.6 21.5H21.5V30.6Q21.5 31.2 20.8 31.2H15.2Q14.5 31.2 14.5 30.6V21.5H5.4Q4.8 21.5 4.8 20.8V15.2Q4.8 14.5 5.4 14.5H14.5Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.3",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      up: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#2a2a2a",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 4.5Q13 3.2 14.3 3.2H21.7Q23 3.2 23 4.5V13H31.5Q32.8 13 32.8 14.3V21.7Q32.8 23 31.5 23H23V31.5Q23 32.8 21.7 32.8H14.3Q13 32.8 13 31.5V23H4.5Q3.2 23 3.2 21.7V14.3Q3.2 13 4.5 13H13Z",
              fill: "#333333",
              stroke: "#1c1c1c",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.5 5.4Q14.5 4.8 15.2 4.8H20.8Q21.5 4.8 21.5 5.4V14.5H30.6Q31.2 14.5 31.2 15.2V20.8Q31.2 21.5 30.6 21.5H21.5V30.6Q21.5 31.2 20.8 31.2H15.2Q14.5 31.2 14.5 30.6V21.5H5.4Q4.8 21.5 4.8 20.8V15.2Q4.8 14.5 5.4 14.5H14.5Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.3",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.8 4.4Q13.8 3.6 14.8 3.6H21.2Q22.2 3.6 22.2 4.4V16H13.8Z",
              fill: "url(#pm-xb-lit-up)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      down: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#2a2a2a",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 4.5Q13 3.2 14.3 3.2H21.7Q23 3.2 23 4.5V13H31.5Q32.8 13 32.8 14.3V21.7Q32.8 23 31.5 23H23V31.5Q23 32.8 21.7 32.8H14.3Q13 32.8 13 31.5V23H4.5Q3.2 23 3.2 21.7V14.3Q3.2 13 4.5 13H13Z",
              fill: "#333333",
              stroke: "#1c1c1c",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.5 5.4Q14.5 4.8 15.2 4.8H20.8Q21.5 4.8 21.5 5.4V14.5H30.6Q31.2 14.5 31.2 15.2V20.8Q31.2 21.5 30.6 21.5H21.5V30.6Q21.5 31.2 20.8 31.2H15.2Q14.5 31.2 14.5 30.6V21.5H5.4Q4.8 21.5 4.8 20.8V15.2Q4.8 14.5 5.4 14.5H14.5Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.3",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.8 20H22.2V31.6Q22.2 32.4 21.2 32.4H14.8Q13.8 32.4 13.8 31.6Z",
              fill: "url(#pm-xb-lit-down)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      left: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#2a2a2a",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 4.5Q13 3.2 14.3 3.2H21.7Q23 3.2 23 4.5V13H31.5Q32.8 13 32.8 14.3V21.7Q32.8 23 31.5 23H23V31.5Q23 32.8 21.7 32.8H14.3Q13 32.8 13 31.5V23H4.5Q3.2 23 3.2 21.7V14.3Q3.2 13 4.5 13H13Z",
              fill: "#333333",
              stroke: "#1c1c1c",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.5 5.4Q14.5 4.8 15.2 4.8H20.8Q21.5 4.8 21.5 5.4V14.5H30.6Q31.2 14.5 31.2 15.2V20.8Q31.2 21.5 30.6 21.5H21.5V30.6Q21.5 31.2 20.8 31.2H15.2Q14.5 31.2 14.5 30.6V21.5H5.4Q4.8 21.5 4.8 20.8V15.2Q4.8 14.5 5.4 14.5H14.5Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.3",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M4.4 13.8H16V22.2H4.4Q3.6 22.2 3.6 21.2V14.8Q3.6 13.8 4.4 13.8Z",
              fill: "url(#pm-xb-lit-left)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      right: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#2a2a2a",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 4.5Q13 3.2 14.3 3.2H21.7Q23 3.2 23 4.5V13H31.5Q32.8 13 32.8 14.3V21.7Q32.8 23 31.5 23H23V31.5Q23 32.8 21.7 32.8H14.3Q13 32.8 13 31.5V23H4.5Q3.2 23 3.2 21.7V14.3Q3.2 13 4.5 13H13Z",
              fill: "#333333",
              stroke: "#1c1c1c",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.5 5.4Q14.5 4.8 15.2 4.8H20.8Q21.5 4.8 21.5 5.4V14.5H30.6Q31.2 14.5 31.2 15.2V20.8Q31.2 21.5 30.6 21.5H21.5V30.6Q21.5 31.2 20.8 31.2H15.2Q14.5 31.2 14.5 30.6V21.5H5.4Q4.8 21.5 4.8 20.8V15.2Q4.8 14.5 5.4 14.5H14.5Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.3",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M20 13.8H31.6Q32.4 13.8 32.4 14.8V21.2Q32.4 22.2 31.6 22.2H20Z",
              fill: "url(#pm-xb-lit-right)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      lb: {
        viewBox: "0 0 46 36",
        width: 46,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M3.5 19.5Q3 10.5 10.5 9.2L39.5 11.8Q43 12.2 42.8 16.5L42.2 24.8Q42 28.5 38 28.2L9.5 26.2Q3.8 25.8 3.5 19.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.8 19.4Q5.4 12.4 11.4 11.4L38.2 13.8Q40.6 14 40.5 17L40 23.8Q39.8 26.2 37.2 26L10.6 24.1Q6 23.8 5.8 19.4Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8 19.3Q7.8 14.2 12.5 13.4L36.8 15.5Q38.3 15.7 38.2 17.5L37.8 22.8Q37.7 24.3 36 24.2L11.8 22.5Q8.2 22.2 8 19.3Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M17.2 15.8V22.2H21.2M23.8 15.8V22.2H27C28.3 22.2 29 21.5 29 20.4C29 19.4 28.3 18.8 27.1 18.8H23.8M26.8 18.8C27.9 18.8 28.6 18.2 28.6 17.2C28.6 16.3 27.9 15.8 26.7 15.8H23.8",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.7",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rb: {
        viewBox: "0 0 46 36",
        width: 46,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M42.5 19.5Q43 10.5 35.5 9.2L6.5 11.8Q3 12.2 3.2 16.5L3.8 24.8Q4 28.5 8 28.2L36.5 26.2Q42.2 25.8 42.5 19.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M40.2 19.4Q40.6 12.4 34.6 11.4L7.8 13.8Q5.4 14 5.5 17L6 23.8Q6.2 26.2 8.8 26L35.4 24.1Q40 23.8 40.2 19.4Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M38 19.3Q38.2 14.2 33.5 13.4L9.2 15.5Q7.7 15.7 7.8 17.5L8.2 22.8Q8.3 24.3 10 24.2L34.2 22.5Q37.8 22.2 38 19.3Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M16.8 22.2V15.8H19.8C21 15.8 21.7 16.4 21.7 17.5C21.7 18.5 21 19.1 19.8 19.1H16.8M19.6 19.1L21.7 22.2M24.2 15.8V22.2H27.4C28.7 22.2 29.4 21.5 29.4 20.4C29.4 19.4 28.7 18.8 27.5 18.8H24.2M27.2 18.8C28.3 18.8 29 18.2 29 17.2C29 16.3 28.3 15.8 27.1 15.8H24.2",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.7",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      lt: {
        viewBox: "0 0 38 36",
        width: 38,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M5.5 32.5L7.2 22Q9.5 3.5 22.5 3.5H27.5Q32.5 3.5 32.5 9.5V28.5Q32.5 30.8 30 31.2L8 34Q5.2 34.3 5.5 32.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M7.8 30.6L9.4 21.5Q11.5 5.8 22.5 5.8H26.8Q30.2 5.8 30.2 10.2V27.6Q30.2 29 28.6 29.2L9.6 31.6Q7.6 31.8 7.8 30.6Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M15.8 29.8V15Q15.8 7.8 22 7.8H24.2Q28 7.8 28 12.2V27.8L15.8 29.8Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M18 19.6V25.2H21.1M22.2 19.6H26.2M24.2 19.6V25.2",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rt: {
        viewBox: "0 0 38 36",
        width: 38,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M32.5 32.5L30.8 22Q28.5 3.5 15.5 3.5H10.5Q5.5 3.5 5.5 9.5V28.5Q5.5 30.8 8 31.2L30 34Q32.8 34.3 32.5 32.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M30.2 30.6L28.6 21.5Q26.5 5.8 15.5 5.8H11.2Q7.8 5.8 7.8 10.2V27.6Q7.8 29 9.4 29.2L28.4 31.6Q30.4 31.8 30.2 30.6Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M22.2 29.8V15Q22.2 7.8 16 7.8H13.8Q10 7.8 10 12.2V27.8L22.2 29.8Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M11.8 25.2V19.6H14.3C15.3 19.6 15.9 20.1 15.9 21.1C15.9 22 15.3 22.5 14.3 22.5H11.8M14.1 22.5L15.9 25.2M17.2 19.6H21.2M19.2 19.6V25.2",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      ls: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M15.4 13.6V22.4H21",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "2.2",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rs: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.8 22.4V13.6H18.9C20.5 13.6 21.4 14.4 21.4 15.9C21.4 17.3 20.5 18.1 18.9 18.1H14.8M18.6 18.1L21.4 22.4",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "2.2",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      l3: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M14.2 2.4H21.8L18 6.4Z",
              fill: "#f5f7fa",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.6",
              rx: "11.2",
              ry: "5.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.2",
              rx: "8.8",
              ry: "3.4",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M3.5 14.5Q3.5 9.2 18 9.2Q32.5 9.2 32.5 14.5Q32.5 18.8 25.2 20.5V27.6Q25.2 30.2 18 30.2Q10.8 30.2 10.8 27.6V20.5Q3.5 18.8 3.5 14.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.6 14.4Q5.6 11 18 11Q30.4 11 30.4 14.4Q30.4 17.5 23.4 18.9V27Q23.4 28.4 18 28.4Q12.6 28.4 12.6 27V18.9Q5.6 17.5 5.6 14.4Z",
              fill: "#3b3b3b",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8.2 14.2Q18 17 27.8 14.2",
              fill: "none",
              stroke: "#686868",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M16.1 20.2V26.2H20.2",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      r3: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M14.2 2.4H21.8L18 6.4Z",
              fill: "#f5f7fa",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.6",
              rx: "11.2",
              ry: "5.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.2",
              rx: "8.8",
              ry: "3.4",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M3.5 14.5Q3.5 9.2 18 9.2Q32.5 9.2 32.5 14.5Q32.5 18.8 25.2 20.5V27.6Q25.2 30.2 18 30.2Q10.8 30.2 10.8 27.6V20.5Q3.5 18.8 3.5 14.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.6 14.4Q5.6 11 18 11Q30.4 11 30.4 14.4Q30.4 17.5 23.4 18.9V27Q23.4 28.4 18 28.4Q12.6 28.4 12.6 27V18.9Q5.6 17.5 5.6 14.4Z",
              fill: "#3b3b3b",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8.2 14.2Q18 17 27.8 14.2",
              fill: "none",
              stroke: "#686868",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M15.8 26.2V20.2H18.7C19.9 20.2 20.5 20.8 20.5 21.8C20.5 22.8 19.9 23.4 18.7 23.4H15.8M18.4 23.4L20.5 26.2",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      view: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M11.5 12.2H20.2V18.8H11.5ZM15.8 18.8V24H24.5V16.2H20.4",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.9",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      menu: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M12.2 13.6H23.8M12.2 18H23.8M12.2 22.4H23.8",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "2.1",
              "stroke-linecap": "round",
            },
          },
        ],
      },
    },
  },
  playstation: {
    defs: [],
    symbols: {
      a: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#444446",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#8b8d92",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.8",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 13 23 23M23 13 13 23",
              fill: "none",
              stroke: "#4b4b4e",
              "stroke-width": "2.6",
              "stroke-linecap": "round",
            },
          },
        ],
      },
      b: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#444446",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#8b8d92",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.8",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "6.5",
              fill: "none",
              stroke: "#4b4b4e",
              "stroke-width": "2.5",
            },
          },
        ],
      },
      x: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#444446",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#8b8d92",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.8",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "12.2",
              y: "12.2",
              width: "11.6",
              height: "11.6",
              rx: "1.2",
              fill: "none",
              stroke: "#4b4b4e",
              "stroke-width": "2.4",
            },
          },
        ],
      },
      y: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#444446",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#8b8d92",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.8",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M18 11.2 24.4 22.4H11.6Z",
              fill: "none",
              stroke: "#4b4b4e",
              "stroke-width": "2.4",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      dpad: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M13 4.8Q13 2.4 18 2.4Q23 2.4 23 4.8L22.2 10.8Q21.8 12.6 18 15.6Q14.2 12.6 13.8 10.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.7 5.5Q18 4.6 21.3 5.5L20.7 10.2Q19.8 11.6 18 13.2Q16.2 11.6 15.3 10.2Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 31.2Q13 33.6 18 33.6Q23 33.6 23 31.2L22.2 25.2Q21.8 23.4 18 20.4Q14.2 23.4 13.8 25.2Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.7 30.5Q18 31.4 21.3 30.5L20.7 25.8Q19.8 24.4 18 22.8Q16.2 24.4 15.3 25.8Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M4.8 13Q2.4 13 2.4 18Q2.4 23 4.8 23L10.8 22.2Q12.6 21.8 15.6 18Q12.6 14.2 10.8 13.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.5 14.7Q4.6 18 5.5 21.3L10.2 20.7Q11.6 19.8 13.2 18Q11.6 16.2 10.2 15.3Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M31.2 13Q33.6 13 33.6 18Q33.6 23 31.2 23L25.2 22.2Q23.4 21.8 20.4 18Q23.4 14.2 25.2 13.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M30.5 14.7Q31.4 18 30.5 21.3L25.8 20.7Q24.4 19.8 22.8 18Q24.4 16.2 25.8 15.3Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M18 6.4 19.6 9H16.4ZM18 29.6 19.6 27H16.4ZM6.4 18 9 16.4V19.6ZM29.6 18 27 16.4V19.6Z",
              fill: "#4b4b4e",
            },
          },
        ],
      },
      up: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M13 4.8Q13 2.4 18 2.4Q23 2.4 23 4.8L22.2 10.8Q21.8 12.6 18 15.6Q14.2 12.6 13.8 10.8Z",
              fill: "#ffffff",
              stroke: "#c8cbd0",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 31.2Q13 33.6 18 33.6Q23 33.6 23 31.2L22.2 25.2Q21.8 23.4 18 20.4Q14.2 23.4 13.8 25.2Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.7 30.5Q18 31.4 21.3 30.5L20.7 25.8Q19.8 24.4 18 22.8Q16.2 24.4 15.3 25.8Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M4.8 13Q2.4 13 2.4 18Q2.4 23 4.8 23L10.8 22.2Q12.6 21.8 15.6 18Q12.6 14.2 10.8 13.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.5 14.7Q4.6 18 5.5 21.3L10.2 20.7Q11.6 19.8 13.2 18Q11.6 16.2 10.2 15.3Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M31.2 13Q33.6 13 33.6 18Q33.6 23 31.2 23L25.2 22.2Q23.4 21.8 20.4 18Q23.4 14.2 25.2 13.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M30.5 14.7Q31.4 18 30.5 21.3L25.8 20.7Q24.4 19.8 22.8 18Q24.4 16.2 25.8 15.3Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M18 6.4 19.6 9H16.4Z",
              fill: "#8b8d92",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M18 29.6 19.6 27H16.4ZM6.4 18 9 16.4V19.6ZM29.6 18 27 16.4V19.6Z",
              fill: "#4b4b4e",
            },
          },
        ],
      },
      down: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M13 4.8Q13 2.4 18 2.4Q23 2.4 23 4.8L22.2 10.8Q21.8 12.6 18 15.6Q14.2 12.6 13.8 10.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.7 5.5Q18 4.6 21.3 5.5L20.7 10.2Q19.8 11.6 18 13.2Q16.2 11.6 15.3 10.2Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 31.2Q13 33.6 18 33.6Q23 33.6 23 31.2L22.2 25.2Q21.8 23.4 18 20.4Q14.2 23.4 13.8 25.2Z",
              fill: "#ffffff",
              stroke: "#c8cbd0",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M4.8 13Q2.4 13 2.4 18Q2.4 23 4.8 23L10.8 22.2Q12.6 21.8 15.6 18Q12.6 14.2 10.8 13.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.5 14.7Q4.6 18 5.5 21.3L10.2 20.7Q11.6 19.8 13.2 18Q11.6 16.2 10.2 15.3Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M31.2 13Q33.6 13 33.6 18Q33.6 23 31.2 23L25.2 22.2Q23.4 21.8 20.4 18Q23.4 14.2 25.2 13.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M30.5 14.7Q31.4 18 30.5 21.3L25.8 20.7Q24.4 19.8 22.8 18Q24.4 16.2 25.8 15.3Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M18 29.6 19.6 27H16.4Z",
              fill: "#8b8d92",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M18 6.4 19.6 9H16.4ZM6.4 18 9 16.4V19.6ZM29.6 18 27 16.4V19.6Z",
              fill: "#4b4b4e",
            },
          },
        ],
      },
      left: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M13 4.8Q13 2.4 18 2.4Q23 2.4 23 4.8L22.2 10.8Q21.8 12.6 18 15.6Q14.2 12.6 13.8 10.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.7 5.5Q18 4.6 21.3 5.5L20.7 10.2Q19.8 11.6 18 13.2Q16.2 11.6 15.3 10.2Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 31.2Q13 33.6 18 33.6Q23 33.6 23 31.2L22.2 25.2Q21.8 23.4 18 20.4Q14.2 23.4 13.8 25.2Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.7 30.5Q18 31.4 21.3 30.5L20.7 25.8Q19.8 24.4 18 22.8Q16.2 24.4 15.3 25.8Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M4.8 13Q2.4 13 2.4 18Q2.4 23 4.8 23L10.8 22.2Q12.6 21.8 15.6 18Q12.6 14.2 10.8 13.8Z",
              fill: "#ffffff",
              stroke: "#c8cbd0",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M31.2 13Q33.6 13 33.6 18Q33.6 23 31.2 23L25.2 22.2Q23.4 21.8 20.4 18Q23.4 14.2 25.2 13.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M30.5 14.7Q31.4 18 30.5 21.3L25.8 20.7Q24.4 19.8 22.8 18Q24.4 16.2 25.8 15.3Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M6.4 18 9 16.4V19.6Z",
              fill: "#8b8d92",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M18 6.4 19.6 9H16.4ZM18 29.6 19.6 27H16.4ZM29.6 18 27 16.4V19.6Z",
              fill: "#4b4b4e",
            },
          },
        ],
      },
      right: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M13 4.8Q13 2.4 18 2.4Q23 2.4 23 4.8L22.2 10.8Q21.8 12.6 18 15.6Q14.2 12.6 13.8 10.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.7 5.5Q18 4.6 21.3 5.5L20.7 10.2Q19.8 11.6 18 13.2Q16.2 11.6 15.3 10.2Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13 31.2Q13 33.6 18 33.6Q23 33.6 23 31.2L22.2 25.2Q21.8 23.4 18 20.4Q14.2 23.4 13.8 25.2Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.7 30.5Q18 31.4 21.3 30.5L20.7 25.8Q19.8 24.4 18 22.8Q16.2 24.4 15.3 25.8Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M4.8 13Q2.4 13 2.4 18Q2.4 23 4.8 23L10.8 22.2Q12.6 21.8 15.6 18Q12.6 14.2 10.8 13.8Z",
              fill: "#8b8d92",
              stroke: "#444446",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.5 14.7Q4.6 18 5.5 21.3L10.2 20.7Q11.6 19.8 13.2 18Q11.6 16.2 10.2 15.3Z",
              fill: "#bdbec3",
              stroke: "#eceef0",
              "stroke-width": "1.1",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M31.2 13Q33.6 13 33.6 18Q33.6 23 31.2 23L25.2 22.2Q23.4 21.8 20.4 18Q23.4 14.2 25.2 13.8Z",
              fill: "#ffffff",
              stroke: "#c8cbd0",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M29.6 18 27 16.4V19.6Z",
              fill: "#8b8d92",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M18 6.4 19.6 9H16.4ZM18 29.6 19.6 27H16.4ZM6.4 18 9 16.4V19.6Z",
              fill: "#4b4b4e",
            },
          },
        ],
      },
      lb: {
        viewBox: "0 0 46 36",
        width: 46,
        height: 36,
        children: [
          {
            tag: "rect",
            attrs: {
              x: "3.5",
              y: "8",
              width: "39",
              height: "20",
              rx: "9",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "5.8",
              y: "10.2",
              width: "34.4",
              height: "15.6",
              rx: "7.2",
              fill: "#333333",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "8",
              y: "12.2",
              width: "30",
              height: "11.6",
              rx: "5.4",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M17.8 14.8V21.2H21.6M25.2 16L27.1 14.8V21.2M25.2 21.2H28.8",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.7",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rb: {
        viewBox: "0 0 46 36",
        width: 46,
        height: 36,
        children: [
          {
            tag: "rect",
            attrs: {
              x: "3.5",
              y: "8",
              width: "39",
              height: "20",
              rx: "9",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "5.8",
              y: "10.2",
              width: "34.4",
              height: "15.6",
              rx: "7.2",
              fill: "#333333",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "8",
              y: "12.2",
              width: "30",
              height: "11.6",
              rx: "5.4",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M17 21.2V14.8H20C21.2 14.8 21.9 15.4 21.9 16.5C21.9 17.5 21.2 18.1 20 18.1H17M19.8 18.1L21.9 21.2M25.2 16L27.1 14.8V21.2M25.2 21.2H28.8",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.7",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      lt: {
        viewBox: "0 0 38 36",
        width: 38,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M5.5 9.5Q5.5 3.5 11.5 3.5H28.5Q33.5 3.5 33.5 9.5V16.5Q33.5 21 29 22.8L25 29.8Q22.5 33.5 16.5 33.5H13.5Q6.5 33.5 6.5 26.5L6 16Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M7.8 9.8Q7.8 5.8 11.8 5.8H28Q31.2 5.8 31.2 9.8V16Q31.2 19.2 27.6 20.8L23.4 28.4Q21.6 31.2 16.8 31.2H13.8Q8.8 31.2 8.8 26L8.2 15.8Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M9.6 10Q9.6 7.8 12.2 7.8H21Q23.8 7.8 23.6 11.8L22.2 24.5Q21.6 29.2 16.2 29.2H13.6Q10.4 29.2 10.4 25.2L10 15.8Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M12.4 11.8V17.4H15.5M17.2 13C17.2 12.1 17.9 11.7 19 11.7C20.1 11.7 20.8 12.2 20.8 13.1C20.8 14.1 19.9 14.8 17.2 17.4H21",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rt: {
        viewBox: "0 0 38 36",
        width: 38,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M32.5 9.5Q32.5 3.5 26.5 3.5H9.5Q4.5 3.5 4.5 9.5V16.5Q4.5 21 9 22.8L13 29.8Q15.5 33.5 21.5 33.5H24.5Q31.5 33.5 31.5 26.5L32 16Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M30.2 9.8Q30.2 5.8 26.2 5.8H10Q6.8 5.8 6.8 9.8V16Q6.8 19.2 10.4 20.8L14.6 28.4Q16.4 31.2 21.2 31.2H24.2Q29.2 31.2 29.2 26L29.8 15.8Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M28.4 10Q28.4 7.8 25.8 7.8H17Q14.2 7.8 14.4 11.8L15.8 24.5Q16.4 29.2 21.8 29.2H24.4Q27.6 29.2 27.6 25.2L28 15.8Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M16.8 17.4V11.8H19.3C20.3 11.8 20.9 12.3 20.9 13.3C20.9 14.2 20.3 14.7 19.3 14.7H16.8M19.1 14.7L20.9 17.4M22.6 13C22.6 12.1 23.3 11.7 24.4 11.7C25.5 11.7 26.2 12.2 26.2 13.1C26.2 14.1 25.3 14.8 22.6 17.4H26.4",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      ls: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M15.4 13.6V22.4H21",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "2.2",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rs: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.8 22.4V13.6H18.9C20.5 13.6 21.4 14.4 21.4 15.9C21.4 17.3 20.5 18.1 18.9 18.1H14.8M18.6 18.1L21.4 22.4",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "2.2",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      l3: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M14.2 2.4H21.8L18 6.4Z",
              fill: "#f5f7fa",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.6",
              rx: "11.2",
              ry: "5.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.2",
              rx: "8.8",
              ry: "3.4",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M3.5 14.5Q3.5 9.2 18 9.2Q32.5 9.2 32.5 14.5Q32.5 18.8 25.2 20.5V27.6Q25.2 30.2 18 30.2Q10.8 30.2 10.8 27.6V20.5Q3.5 18.8 3.5 14.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.6 14.4Q5.6 11 18 11Q30.4 11 30.4 14.4Q30.4 17.5 23.4 18.9V27Q23.4 28.4 18 28.4Q12.6 28.4 12.6 27V18.9Q5.6 17.5 5.6 14.4Z",
              fill: "#3b3b3b",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8.2 14.2Q18 17 27.8 14.2",
              fill: "none",
              stroke: "#686868",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M16.1 20.2V26.2H20.2",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      r3: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M14.2 2.4H21.8L18 6.4Z",
              fill: "#f5f7fa",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.6",
              rx: "11.2",
              ry: "5.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.2",
              rx: "8.8",
              ry: "3.4",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M3.5 14.5Q3.5 9.2 18 9.2Q32.5 9.2 32.5 14.5Q32.5 18.8 25.2 20.5V27.6Q25.2 30.2 18 30.2Q10.8 30.2 10.8 27.6V20.5Q3.5 18.8 3.5 14.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.6 14.4Q5.6 11 18 11Q30.4 11 30.4 14.4Q30.4 17.5 23.4 18.9V27Q23.4 28.4 18 28.4Q12.6 28.4 12.6 27V18.9Q5.6 17.5 5.6 14.4Z",
              fill: "#3b3b3b",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8.2 14.2Q18 17 27.8 14.2",
              fill: "none",
              stroke: "#686868",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M15.8 26.2V20.2H18.7C19.9 20.2 20.5 20.8 20.5 21.8C20.5 22.8 19.9 23.4 18.7 23.4H15.8M18.4 23.4L20.5 26.2",
              fill: "none",
              stroke: "#c8ccd4",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      view: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.2 4.6 13.8 8.2M17.4 3.4V7.4M22.8 4.6 21.2 8.2",
              fill: "none",
              stroke: "#eceef0",
              "stroke-width": "1.9",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "g",
            attrs: {
              transform: "rotate(-11 18 22)",
            },
            children: [
              {
                tag: "rect",
                attrs: {
                  x: "10.8",
                  y: "10.8",
                  width: "14.4",
                  height: "22.4",
                  rx: "7.2",
                  fill: "#444446",
                },
              },
              {
                tag: "rect",
                attrs: {
                  x: "12.6",
                  y: "12.6",
                  width: "10.8",
                  height: "18.8",
                  rx: "5.4",
                  fill: "#8b8d92",
                },
              },
              {
                tag: "rect",
                attrs: {
                  x: "14.2",
                  y: "14.2",
                  width: "7.6",
                  height: "15.6",
                  rx: "3.8",
                  fill: "#bdbec3",
                  stroke: "#eceef0",
                  "stroke-width": "1.5",
                },
              },
            ],
          },
        ],
      },
      menu: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M13.5 3.6H22.5M13.5 6.4H22.5M13.5 9.2H22.5",
              fill: "none",
              stroke: "#eceef0",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "g",
            attrs: {
              transform: "rotate(11 18 22.5)",
            },
            children: [
              {
                tag: "rect",
                attrs: {
                  x: "10.8",
                  y: "11.5",
                  width: "14.4",
                  height: "22",
                  rx: "7.2",
                  fill: "#444446",
                },
              },
              {
                tag: "rect",
                attrs: {
                  x: "12.6",
                  y: "13.3",
                  width: "10.8",
                  height: "18.4",
                  rx: "5.4",
                  fill: "#8b8d92",
                },
              },
              {
                tag: "rect",
                attrs: {
                  x: "14.2",
                  y: "14.9",
                  width: "7.6",
                  height: "15.2",
                  rx: "3.8",
                  fill: "#bdbec3",
                  stroke: "#eceef0",
                  "stroke-width": "1.5",
                },
              },
            ],
          },
        ],
      },
    },
  },
  nintendo: {
    defs: [
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-ns-lit-up",
          x1: "0",
          y1: "0",
          x2: "0",
          y2: "1",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-ns-lit-down",
          x1: "0",
          y1: "1",
          x2: "0",
          y2: "0",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-ns-lit-left",
          x1: "0",
          y1: "0",
          x2: "1",
          y2: "0",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-ns-lit-right",
          x1: "1",
          y1: "0",
          x2: "0",
          y2: "0",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
    ],
    symbols: {
      a: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.4 12.6V23.4H19C21 23.4 22.2 22.3 22.2 20.5C22.2 18.8 21.1 17.9 19.1 17.9H14.4M18.8 17.9C20.5 17.9 21.6 16.9 21.6 15.2C21.6 13.6 20.5 12.6 18.7 12.6H14.4",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.4",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      b: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.4 23.4 18 12.6 22.6 23.4M15.2 19.7H20.8",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.5",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      x: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.4 12.6 18 18.2 22.6 12.6M18 18.2V23.4",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.5",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      y: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.8 12.8 22.2 23.2M22.2 12.8 13.8 23.2",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.5",
              "stroke-linecap": "round",
            },
          },
        ],
      },
      dpad: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      up: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.8 4.4Q13.8 3.6 14.8 3.6H21.2Q22.2 3.6 22.2 4.4V16H13.8Z",
              fill: "url(#pm-ns-lit-up)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      down: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.8 20H22.2V31.6Q22.2 32.4 21.2 32.4H14.8Q13.8 32.4 13.8 31.6Z",
              fill: "url(#pm-ns-lit-down)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      left: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M4.4 13.8H16V22.2H4.4Q3.6 22.2 3.6 21.2V14.8Q3.6 13.8 4.4 13.8Z",
              fill: "url(#pm-ns-lit-left)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      right: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M20 13.8H31.6Q32.4 13.8 32.4 14.8V21.2Q32.4 22.2 31.6 22.2H20Z",
              fill: "url(#pm-ns-lit-right)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      lb: {
        viewBox: "0 0 46 36",
        width: 46,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M3.5 23.5V17.5Q3.5 8 16.5 8H38.5Q42.5 8 42.5 12V24Q42.5 28 38.5 28H8Q3.5 28 3.5 23.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.8 23V17.6Q5.8 10.2 16.8 10.2H38Q40.2 10.2 40.2 12.6V23.4Q40.2 25.8 38 25.8H8.6Q5.8 25.8 5.8 23Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8 22.4V17.8Q8 12.2 17.2 12.2H36.8Q38.2 12.2 38.2 13.8V22.4Q38.2 23.8 36.8 23.8H9.8Q8 23.8 8 22.4Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M21 14.8V21.4H25.4",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rb: {
        viewBox: "0 0 46 36",
        width: 46,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M42.5 23.5V17.5Q42.5 8 29.5 8H7.5Q3.5 8 3.5 12V24Q3.5 28 7.5 28H38Q42.5 28 42.5 23.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M40.2 23V17.6Q40.2 10.2 29.2 10.2H8Q5.8 10.2 5.8 12.6V23.4Q5.8 25.8 8 25.8H37.4Q40.2 25.8 40.2 23Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M38 22.4V17.8Q38 12.2 28.8 12.2H9.2Q7.8 12.2 7.8 13.8V22.4Q7.8 23.8 9.2 23.8H36.2Q38 23.8 38 22.4Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M20.2 21.4V14.8H23.4C24.7 14.8 25.4 15.5 25.4 16.6C25.4 17.7 24.7 18.3 23.4 18.3H20.2M23.1 18.3L25.4 21.4",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      lt: {
        viewBox: "0 0 38 36",
        width: 38,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M4.5 28.5V16.5Q4.5 3.5 19.5 3.5H28.5Q33.5 3.5 33.5 8.5V27.5Q33.5 32.5 28.5 32.5H9.5Q4.5 32.5 4.5 28.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M6.8 27.8V16.8Q6.8 5.8 19.5 5.8H28Q31.2 5.8 31.2 9V27Q31.2 30.2 28 30.2H10Q6.8 30.2 6.8 27.8Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M9.2 27V17Q9.2 8 19.6 8H27Q29 8 29 10.2V26.2Q29 28.2 27 28.2H11Q9.2 28.2 9.2 27Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 16.2H18.4L14.2 22H18.4M20.6 16.2V22H24.2",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.65",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rt: {
        viewBox: "0 0 38 36",
        width: 38,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M33.5 28.5V16.5Q33.5 3.5 18.5 3.5H9.5Q4.5 3.5 4.5 8.5V27.5Q4.5 32.5 9.5 32.5H28.5Q33.5 32.5 33.5 28.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M31.2 27.8V16.8Q31.2 5.8 18.5 5.8H10Q6.8 5.8 6.8 9V27Q6.8 30.2 10 30.2H28Q31.2 30.2 31.2 27.8Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M28.8 27V17Q28.8 8 18.4 8H11Q9 8 9 10.2V26.2Q9 28.2 11 28.2H27Q28.8 28.2 28.8 27Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.6 16.2H17.8L13.6 22H17.8M20 22V16.2H22.6C23.6 16.2 24.3 16.7 24.3 17.7C24.3 18.6 23.6 19.2 22.6 19.2H20M22.4 19.2L24.3 22",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.65",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      ls: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M15.4 13.6V22.4H21",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "2.2",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rs: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.8 22.4V13.6H18.9C20.5 13.6 21.4 14.4 21.4 15.9C21.4 17.3 20.5 18.1 18.9 18.1H14.8M18.6 18.1L21.4 22.4",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "2.2",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      l3: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M14.2 2.4H21.8L18 6.4Z",
              fill: "#f5f7fa",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.6",
              rx: "11.2",
              ry: "5.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.2",
              rx: "8.8",
              ry: "3.4",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M3.5 14.5Q3.5 9.2 18 9.2Q32.5 9.2 32.5 14.5Q32.5 18.8 25.2 20.5V27.6Q25.2 30.2 18 30.2Q10.8 30.2 10.8 27.6V20.5Q3.5 18.8 3.5 14.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.6 14.4Q5.6 11 18 11Q30.4 11 30.4 14.4Q30.4 17.5 23.4 18.9V27Q23.4 28.4 18 28.4Q12.6 28.4 12.6 27V18.9Q5.6 17.5 5.6 14.4Z",
              fill: "#3b3b3b",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8.2 14.2Q18 17 27.8 14.2",
              fill: "none",
              stroke: "#686868",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M16.1 20.2V26.2H20.2",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      r3: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M14.2 2.4H21.8L18 6.4Z",
              fill: "#f5f7fa",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.6",
              rx: "11.2",
              ry: "5.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.2",
              rx: "8.8",
              ry: "3.4",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M3.5 14.5Q3.5 9.2 18 9.2Q32.5 9.2 32.5 14.5Q32.5 18.8 25.2 20.5V27.6Q25.2 30.2 18 30.2Q10.8 30.2 10.8 27.6V20.5Q3.5 18.8 3.5 14.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.6 14.4Q5.6 11 18 11Q30.4 11 30.4 14.4Q30.4 17.5 23.4 18.9V27Q23.4 28.4 18 28.4Q12.6 28.4 12.6 27V18.9Q5.6 17.5 5.6 14.4Z",
              fill: "#3b3b3b",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8.2 14.2Q18 17 27.8 14.2",
              fill: "none",
              stroke: "#686868",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M15.8 26.2V20.2H18.7C19.9 20.2 20.5 20.8 20.5 21.8C20.5 22.8 19.9 23.4 18.7 23.4H15.8M18.4 23.4L20.5 26.2",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      view: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "rect",
            attrs: {
              x: "4",
              y: "11.5",
              width: "28",
              height: "13",
              rx: "4.5",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "6.2",
              y: "13.7",
              width: "23.6",
              height: "8.6",
              rx: "2.8",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M12.5 18H23.5",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.4",
              "stroke-linecap": "round",
            },
          },
        ],
      },
      menu: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 6.2Q12.5 4.2 14.5 4.2H21.5Q23.5 4.2 23.5 6.2V12.5H29.8Q31.8 12.5 31.8 14.5V21.5Q31.8 23.5 29.8 23.5H23.5V29.8Q23.5 31.8 21.5 31.8H14.5Q12.5 31.8 12.5 29.8V23.5H6.2Q4.2 23.5 4.2 21.5V14.5Q4.2 12.5 6.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.6 7.4Q14.6 6.4 15.6 6.4H20.4Q21.4 6.4 21.4 7.4V14.6H28.6Q29.6 14.6 29.6 15.6V20.4Q29.6 21.4 28.6 21.4H21.4V28.6Q21.4 29.6 20.4 29.6H15.6Q14.6 29.6 14.6 28.6V21.4H7.4Q6.4 21.4 6.4 20.4V15.6Q6.4 14.6 7.4 14.6H14.6Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M12.5 18H23.5M18 12.5V23.5",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.2",
              "stroke-linecap": "round",
            },
          },
        ],
      },
    },
  },
  steamdeck: {
    defs: [
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-sd-lit-up",
          x1: "0",
          y1: "0",
          x2: "0",
          y2: "1",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-sd-lit-down",
          x1: "0",
          y1: "1",
          x2: "0",
          y2: "0",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-sd-lit-left",
          x1: "0",
          y1: "0",
          x2: "1",
          y2: "0",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
      {
        tag: "linearGradient",
        attrs: {
          id: "pm-sd-lit-right",
          x1: "1",
          y1: "0",
          x2: "0",
          y2: "0",
        },
        children: [
          {
            tag: "stop",
            attrs: {
              offset: "0%",
              "stop-color": "#ffffff",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "72%",
              "stop-color": "#f2f4f7",
            },
          },
          {
            tag: "stop",
            attrs: {
              offset: "100%",
              "stop-color": "#4c4c4c",
            },
          },
        ],
      },
    ],
    symbols: {
      a: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.4 23.4 18 12.6 22.6 23.4M15.2 19.7H20.8",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.5",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      b: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.4 12.6V23.4H19C21 23.4 22.2 22.3 22.2 20.5C22.2 18.8 21.1 17.9 19.1 17.9H14.4M18.8 17.9C20.5 17.9 21.6 16.9 21.6 15.2C21.6 13.6 20.5 12.6 18.7 12.6H14.4",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.4",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      x: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.8 12.8 22.2 23.2M22.2 12.8 13.8 23.2",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.5",
              "stroke-linecap": "round",
            },
          },
        ],
      },
      y: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11.6",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.4 12.6 18 18.2 22.6 12.6M18 18.2V23.4",
              fill: "none",
              stroke: "#eceef2",
              "stroke-width": "2.5",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      dpad: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      up: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.8 4.4Q13.8 3.6 14.8 3.6H21.2Q22.2 3.6 22.2 4.4V16H13.8Z",
              fill: "url(#pm-sd-lit-up)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      down: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M13.8 20H22.2V31.6Q22.2 32.4 21.2 32.4H14.8Q13.8 32.4 13.8 31.6Z",
              fill: "url(#pm-sd-lit-down)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      left: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M4.4 13.8H16V22.2H4.4Q3.6 22.2 3.6 21.2V14.8Q3.6 13.8 4.4 13.8Z",
              fill: "url(#pm-sd-lit-left)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      right: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M12.5 4.2Q12.5 2.6 14.1 2.6H21.9Q23.5 2.6 23.5 4.2V12.5H31.8Q33.4 12.5 33.4 14.1V21.9Q33.4 23.5 31.8 23.5H23.5V31.8Q23.5 33.4 21.9 33.4H14.1Q12.5 33.4 12.5 31.8V23.5H4.2Q2.6 23.5 2.6 21.9V14.1Q2.6 12.5 4.2 12.5H12.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.2 5.2Q14.2 4.4 15 4.4H21Q21.8 4.4 21.8 5.2V14.2H30.8Q31.6 14.2 31.6 15V21Q31.6 21.8 30.8 21.8H21.8V30.8Q21.8 31.6 21 31.6H15Q14.2 31.6 14.2 30.8V21.8H5.2Q4.4 21.8 4.4 21V15Q4.4 14.2 5.2 14.2H14.2Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M20 13.8H31.6Q32.4 13.8 32.4 14.8V21.2Q32.4 22.2 31.6 22.2H20Z",
              fill: "url(#pm-sd-lit-right)",
              stroke: "#d0d4dc",
              "stroke-width": "0.9",
            },
          },
        ],
      },
      lb: {
        viewBox: "0 0 46 36",
        width: 46,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M4.2 26.8Q2.2 21.8 5.2 17.5L19.5 6.8Q23 4.4 26.5 6.8Q29 8.6 33.5 8.5Q39.5 8.3 41.2 13.8L42.5 18.2Q43.4 22 39 24.4L14.5 31Q7 33 4.2 26.8Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M6.4 25.8Q4.8 22 7.2 18.8L20.4 9Q22.8 7.2 25.4 9Q28.2 11 33 10.8Q37.4 10.6 38.8 14.6L39.8 18.2Q40.4 20.8 37.2 22.4L14.2 28.6Q8.5 30.2 6.4 25.8Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8.8 24.6Q7.8 22.2 9.4 20L20.8 11.4Q22.4 10.2 24.2 11.6Q27 14 32.4 13.8Q35.6 13.6 36.6 16.4L37.2 18.4Q37.6 19.8 35.6 20.8L14.2 26.6Q10.2 27.6 8.8 24.6Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "g",
            attrs: {
              transform: "translate(-3.5 2.4) rotate(-17 23 18)",
            },
            children: [
              {
                tag: "path",
                attrs: {
                  d: "M18 15V21H21.5M24.8 16.1L26.6 15V21M24.8 21H28.2",
                  fill: "none",
                  stroke: "#d4d7de",
                  "stroke-width": "1.65",
                  "stroke-linecap": "round",
                  "stroke-linejoin": "round",
                },
              },
            ],
          },
        ],
      },
      rb: {
        viewBox: "0 0 46 36",
        width: 46,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M41.8 26.8Q43.8 21.8 40.8 17.5L26.5 6.8Q23 4.4 19.5 6.8Q17 8.6 12.5 8.5Q6.5 8.3 4.8 13.8L3.5 18.2Q2.6 22 7 24.4L31.5 31Q39 33 41.8 26.8Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M39.6 25.8Q41.2 22 38.8 18.8L25.6 9Q23.2 7.2 20.6 9Q17.8 11 13 10.8Q8.6 10.6 7.2 14.6L6.2 18.2Q5.6 20.8 8.8 22.4L31.8 28.6Q37.5 30.2 39.6 25.8Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M37.2 24.6Q38.2 22.2 36.6 20L25.2 11.4Q23.6 10.2 21.8 11.6Q19 14 13.6 13.8Q10.4 13.6 9.4 16.4L8.8 18.4Q8.4 19.8 10.4 20.8L31.8 26.6Q35.8 27.6 37.2 24.6Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "g",
            attrs: {
              transform: "translate(3.5 2.4) rotate(17 23 18)",
            },
            children: [
              {
                tag: "path",
                attrs: {
                  d: "M17.4 21V15H20.2C21.3 15 21.9 15.6 21.9 16.6C21.9 17.6 21.3 18.1 20.2 18.1H17.4M20 18.1L21.9 21M24.9 16.1L26.7 15V21M24.9 21H28.3",
                  fill: "none",
                  stroke: "#d4d7de",
                  "stroke-width": "1.65",
                  "stroke-linecap": "round",
                  "stroke-linejoin": "round",
                },
              },
            ],
          },
        ],
      },
      lt: {
        viewBox: "0 0 38 36",
        width: 38,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M5.5 9.5Q5.5 3.5 11.5 3.5H28.5Q33.5 3.5 33.5 9.5V16.5Q33.5 21 29 22.8L25 29.8Q22.5 33.5 16.5 33.5H13.5Q6.5 33.5 6.5 26.5L6 16Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M7.8 9.8Q7.8 5.8 11.8 5.8H28Q31.2 5.8 31.2 9.8V16Q31.2 19.2 27.6 20.8L23.4 28.4Q21.6 31.2 16.8 31.2H13.8Q8.8 31.2 8.8 26L8.2 15.8Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M9.6 10Q9.6 7.8 12.2 7.8H21Q23.8 7.8 23.6 11.8L22.2 24.5Q21.6 29.2 16.2 29.2H13.6Q10.4 29.2 10.4 25.2L10 15.8Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M12.4 11.8V17.4H15.5M17.2 13C17.2 12.1 17.9 11.7 19 11.7C20.1 11.7 20.8 12.2 20.8 13.1C20.8 14.1 19.9 14.8 17.2 17.4H21",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rt: {
        viewBox: "0 0 38 36",
        width: 38,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M32.5 9.5Q32.5 3.5 26.5 3.5H9.5Q4.5 3.5 4.5 9.5V16.5Q4.5 21 9 22.8L13 29.8Q15.5 33.5 21.5 33.5H24.5Q31.5 33.5 31.5 26.5L32 16Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M30.2 9.8Q30.2 5.8 26.2 5.8H10Q6.8 5.8 6.8 9.8V16Q6.8 19.2 10.4 20.8L14.6 28.4Q16.4 31.2 21.2 31.2H24.2Q29.2 31.2 29.2 26L29.8 15.8Z",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M28.4 10Q28.4 7.8 25.8 7.8H17Q14.2 7.8 14.4 11.8L15.8 24.5Q16.4 29.2 21.8 29.2H24.4Q27.6 29.2 27.6 25.2L28 15.8Z",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M16.8 17.4V11.8H19.3C20.3 11.8 20.9 12.3 20.9 13.3C20.9 14.2 20.3 14.7 19.3 14.7H16.8M19.1 14.7L20.9 17.4M22.6 13C22.6 12.1 23.3 11.7 24.4 11.7C25.5 11.7 26.2 12.2 26.2 13.1C26.2 14.1 25.3 14.8 22.6 17.4H26.4",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      ls: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M15.4 13.6V22.4H21",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "2.2",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      rs: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "16",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "13.8",
              fill: "#333333",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "11",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.6",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M14.8 22.4V13.6H18.9C20.5 13.6 21.4 14.4 21.4 15.9C21.4 17.3 20.5 18.1 18.9 18.1H14.8M18.6 18.1L21.4 22.4",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "2.2",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      l3: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M14.2 2.4H21.8L18 6.4Z",
              fill: "#f5f7fa",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.6",
              rx: "11.2",
              ry: "5.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.2",
              rx: "8.8",
              ry: "3.4",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M3.5 14.5Q3.5 9.2 18 9.2Q32.5 9.2 32.5 14.5Q32.5 18.8 25.2 20.5V27.6Q25.2 30.2 18 30.2Q10.8 30.2 10.8 27.6V20.5Q3.5 18.8 3.5 14.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.6 14.4Q5.6 11 18 11Q30.4 11 30.4 14.4Q30.4 17.5 23.4 18.9V27Q23.4 28.4 18 28.4Q12.6 28.4 12.6 27V18.9Q5.6 17.5 5.6 14.4Z",
              fill: "#3b3b3b",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8.2 14.2Q18 17 27.8 14.2",
              fill: "none",
              stroke: "#686868",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M16.1 20.2V26.2H20.2",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      r3: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "path",
            attrs: {
              d: "M14.2 2.4H21.8L18 6.4Z",
              fill: "#f5f7fa",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.6",
              rx: "11.2",
              ry: "5.2",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "ellipse",
            attrs: {
              cx: "18",
              cy: "28.2",
              rx: "8.8",
              ry: "3.4",
              fill: "#333333",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M3.5 14.5Q3.5 9.2 18 9.2Q32.5 9.2 32.5 14.5Q32.5 18.8 25.2 20.5V27.6Q25.2 30.2 18 30.2Q10.8 30.2 10.8 27.6V20.5Q3.5 18.8 3.5 14.5Z",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M5.6 14.4Q5.6 11 18 11Q30.4 11 30.4 14.4Q30.4 17.5 23.4 18.9V27Q23.4 28.4 18 28.4Q12.6 28.4 12.6 27V18.9Q5.6 17.5 5.6 14.4Z",
              fill: "#3b3b3b",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M8.2 14.2Q18 17 27.8 14.2",
              fill: "none",
              stroke: "#686868",
              "stroke-width": "1.6",
              "stroke-linecap": "round",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M15.8 26.2V20.2H18.7C19.9 20.2 20.5 20.8 20.5 21.8C20.5 22.8 19.9 23.4 18.7 23.4H15.8M18.4 23.4L20.5 26.2",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.8",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      view: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "rect",
            attrs: {
              x: "2.5",
              y: "9",
              width: "31",
              height: "18",
              rx: "9",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "4.8",
              y: "11.2",
              width: "26.4",
              height: "13.6",
              rx: "6.8",
              fill: "#333333",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "6.8",
              y: "13",
              width: "22.4",
              height: "10",
              rx: "5",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
            },
          },
          {
            tag: "path",
            attrs: {
              d: "M12.2 15.2H18.8V19.6H12.2ZM16.2 19.8V21.8H23.2V17.4H19.1",
              fill: "none",
              stroke: "#d4d7de",
              "stroke-width": "1.5",
              "stroke-linejoin": "round",
            },
          },
        ],
      },
      menu: {
        viewBox: "0 0 36 36",
        width: 36,
        height: 36,
        children: [
          {
            tag: "rect",
            attrs: {
              x: "2.5",
              y: "9",
              width: "31",
              height: "18",
              rx: "9",
              fill: "#1c1c1c",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "4.8",
              y: "11.2",
              width: "26.4",
              height: "13.6",
              rx: "6.8",
              fill: "#333333",
            },
          },
          {
            tag: "rect",
            attrs: {
              x: "6.8",
              y: "13",
              width: "22.4",
              height: "10",
              rx: "5",
              fill: "#4c4c4c",
              stroke: "#646464",
              "stroke-width": "1.4",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "13",
              cy: "18",
              r: "1.5",
              fill: "#d4d7de",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "18",
              cy: "18",
              r: "1.5",
              fill: "#d4d7de",
            },
          },
          {
            tag: "circle",
            attrs: {
              cx: "23",
              cy: "18",
              r: "1.5",
              fill: "#d4d7de",
            },
          },
        ],
      },
    },
  },
};
