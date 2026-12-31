import { type PadFamily } from "../pad/glyphs.ts";

/** Where everything sits on each family's controller, drawn 640 by 400. */

export interface Point {
  x: number;
  y: number;
}

export interface PadShape {
  body: string;
  left: Point;
  right: Point;
  stick: number;
  dpad: Point & { size: number };
  face: Point & { gap: number; size: number };
  view: Point;
  menu: Point;
  /** The left ones. The right ones are their mirror image. */
  bumper: string;
  trigger: string;
  triggerBox: { x: number; y: number; width: number; height: number };
  /** Where L and R go on them. */
  bumperLabel: Point;
  triggerLabel: Point;
  /** What only this one has: a touchpad, a screen, a home button. */
  details: string[];
}

const disc = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

const box = (x: number, y: number, width: number, height: number, r: number): string =>
  `M${x + r} ${y}h${width - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${height - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - width}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - height}a${r} ${r} 0 0 1 ${r} ${-r}Z`;

const SHOULDERS = {
  bumper: "M126 102C136 82 160 73 190 73H240C247 73 251 77 250 84L248 104H126Z",
  trigger: "M147 74C147 42 160 20 186 20C208 20 220 38 221 74Z",
  triggerBox: { x: 147, y: 20, width: 74, height: 54 },
  bumperLabel: { x: 196, y: 85 },
  triggerLabel: { x: 185, y: 50 },
};

const xbox: PadShape = {
  body: "M196 90C156 84 122 94 106 124C78 178 54 264 58 322C61 358 86 372 110 362C144 348 166 306 198 286C216 275 236 272 262 272H378C404 272 424 275 442 286C474 306 496 348 530 362C554 372 579 358 582 322C586 264 562 178 534 124C518 94 484 84 444 90C420 94 404 102 380 102H260C236 102 220 94 196 90Z",
  left: { x: 178, y: 158 },
  right: { x: 388, y: 224 },
  stick: 35,
  dpad: { x: 252, y: 224, size: 78 },
  face: { x: 462, y: 158, gap: 33, size: 37 },
  view: { x: 286, y: 158 },
  menu: { x: 354, y: 158 },
  ...SHOULDERS,
  details: [disc(320, 128, 13)],
};

export const SHAPES: Record<PadFamily, PadShape> = {
  xbox,
  playstation: {
    body: "M190 88C150 82 116 92 100 126C74 184 40 292 46 346C50 384 82 392 106 368C136 338 152 292 186 280C206 273 230 274 256 274H384C410 274 434 273 454 280C488 292 504 338 534 368C558 392 590 384 594 346C600 292 566 184 540 126C524 92 490 82 450 88C430 91 416 94 396 94H244C224 94 210 91 190 88Z",
    left: { x: 236, y: 228 },
    right: { x: 404, y: 228 },
    stick: 36,
    dpad: { x: 160, y: 162, size: 78 },
    face: { x: 480, y: 162, gap: 33, size: 37 },
    view: { x: 229, y: 122 },
    menu: { x: 411, y: 122 },
    ...SHOULDERS,
    details: [box(252, 104, 136, 78, 12), disc(320, 214, 9)],
  },
  nintendo: {
    ...xbox,
    body: "M190 88C144 80 108 96 94 130C70 188 50 268 58 326C63 362 92 372 116 354C146 330 162 296 194 282C212 274 236 272 262 272H378C404 272 428 274 446 282C478 296 494 330 524 354C548 372 577 362 582 326C590 268 570 188 546 130C532 96 496 80 450 88C424 93 406 96 380 96H260C234 96 216 93 190 88Z",
    view: { x: 272, y: 126 },
    menu: { x: 368, y: 126 },
    details: [disc(346, 164, 10), box(286, 156, 16, 16, 4)],
  },
  steamdeck: {
    body: "M92 92H548C592 92 618 118 618 160V262C618 306 590 332 548 332H92C50 332 22 306 22 262V160C22 118 48 92 92 92Z",
    left: { x: 144, y: 150 },
    right: { x: 496, y: 150 },
    stick: 27,
    dpad: { x: 78, y: 154, size: 62 },
    face: { x: 562, y: 154, gap: 24, size: 28 },
    view: { x: 108, y: 110 },
    menu: { x: 532, y: 110 },
    bumper: "M40 104C48 82 66 72 92 72H158C166 72 169 76 169 82V104Z",
    trigger: "M52 74C54 44 68 26 92 26C114 26 126 42 128 74Z",
    triggerBox: { x: 52, y: 26, width: 76, height: 48 },
    bumperLabel: { x: 112, y: 84 },
    triggerLabel: { x: 90, y: 54 },
    details: [box(186, 112, 268, 178, 8), box(96, 206, 68, 68, 10), box(476, 206, 68, 68, 10)],
  },
};
