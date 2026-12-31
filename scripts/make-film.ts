import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";

import { chromium } from "@playwright/test";

import prepareBrowser, { browserPath } from "../e2e/browser.ts";

/**
 * Draws the video of the first run: a minute at a lighthouse, from dusk to dawn, so that a jump of ten
 * seconds shows. Needs ffmpeg. Run it with `vp run film`, and only after changing the drawing.
 */

const WIDTH = 960;
const HEIGHT = 540;
const SECONDS = 60;
const RATE = 18;
const OUT = path.resolve("src/welcome/lighthouse.webm");

/** Runs in the page. `t` goes from 0 to 1 over the whole film. */
function draw(context: CanvasRenderingContext2D, t: number, seconds: number): void {
  const mix = (stops: readonly (readonly [number, number, number])[]): string => {
    const at = t * (stops.length - 1);
    const from = stops[Math.floor(at)] ?? [0, 0, 0];
    const to = stops[Math.ceil(at)] ?? from;
    const share = at % 1;
    return `rgb(${from.map((value, i) => Math.round(value + ((to[i] ?? value) - value) * share)).join(" ")})`;
  };
  const fill = (color: string, ...points: number[]): void => {
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < points.length; i += 2) {
      context.lineTo(points[i] ?? 0, points[i + 1] ?? 0);
    }
    context.fill();
  };
  const disc = (color: string, x: number, y: number, r: number): void => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  };
  // Bands of sky, warm at dusk, blue at night, pink at dawn.
  const bands = [
    [
      [74, 63, 114],
      [28, 42, 86],
      [20, 31, 68],
      [40, 52, 104],
      [136, 118, 173],
    ],
    [
      [166, 92, 116],
      [39, 57, 109],
      [28, 42, 86],
      [70, 78, 138],
      [220, 158, 180],
    ],
    [
      [232, 135, 90],
      [54, 75, 133],
      [39, 57, 109],
      [120, 108, 160],
      [248, 190, 180],
    ],
    [
      [247, 178, 103],
      [70, 94, 152],
      [50, 70, 124],
      [170, 134, 170],
      [251, 216, 200],
    ],
  ] as const;
  for (const [i, stops] of bands.entries()) {
    context.fillStyle = mix(stops);
    context.fillRect(0, i * 92, 960, 540);
  }
  const night = Math.max(0, Math.min(1, Math.min(t * 5 - 0.6, (1 - t) * 5 - 0.6)));
  context.globalAlpha = night;
  for (let i = 0; i < 46; i += 1) {
    context.fillStyle = "#fff";
    context.fillRect((i * 211) % 960, (i * 97) % 300, 3, 3);
  }
  context.globalAlpha = 1;
  const arc = Math.PI * (0.08 + t * 0.84);
  disc("#fff1d0", 480 - Math.cos(arc) * 440, 400 - Math.sin(arc) * 320, 34);

  // The light turns once in eight seconds. Seen from the side, the beam widens and narrows.
  const lamp = { x: 700, y: 170 };
  const turn = Math.cos((seconds / 8) * Math.PI * 2);
  context.globalAlpha = (0.2 + night * 0.7) * Math.abs(turn) ** 0.6;
  const reach = Math.sign(turn) * 1000;
  fill(
    "#ffe9a8",
    lamp.x,
    lamp.y,
    lamp.x + reach,
    lamp.y - 110 * Math.abs(turn),
    lamp.x + reach,
    lamp.y + 130 * Math.abs(turn),
  );
  context.globalAlpha = 1;

  const wave = (color: string, y: number, height: number, length: number, speed: number): void => {
    const points = [0, 540];
    for (let x = 0; x <= 960; x += 12) {
      points.push(x, y + Math.sin(x / length + seconds * speed) * height);
    }
    fill(color, ...points, 960, 540);
  };
  wave(
    mix([
      [120, 74, 104],
      [22, 48, 92],
      [18, 38, 78],
      [60, 70, 124],
      [150, 120, 165],
    ]),
    390,
    3,
    60,
    0.9,
  );
  // A boat crosses while the film plays.
  const boat = { x: 60 + t * 520, y: 414 + Math.sin(seconds * 1.1) * 3 };
  fill("#f4efe6", boat.x + 4, boat.y - 66, boat.x + 4, boat.y - 8, boat.x + 42, boat.y - 8);
  fill("#e2574c", boat.x - 2, boat.y - 54, boat.x - 2, boat.y - 8, boat.x - 26, boat.y - 8);
  fill(
    "#0a1730",
    boat.x - 36,
    boat.y - 4,
    boat.x + 50,
    boat.y - 4,
    boat.x + 36,
    boat.y + 14,
    boat.x - 24,
    boat.y + 14,
  );
  wave(
    mix([
      [84, 52, 88],
      [15, 35, 72],
      [12, 28, 60],
      [44, 52, 100],
      [112, 90, 140],
    ]),
    426,
    5,
    46,
    1.2,
  );

  // The rock and the lighthouse.
  context.fillStyle = "#0a1730";
  context.beginPath();
  context.moveTo(500, 540);
  context.bezierCurveTo(550, 440, 620, 408, 710, 406);
  context.bezierCurveTo(810, 404, 880, 440, 920, 540);
  context.fill();
  const half = (y: number): number => 30 + ((y - 206) / 206) * 22;
  const tower = (color: string, top: number, bottom: number): void =>
    fill(
      color,
      700 - half(top),
      top,
      700 + half(top),
      top,
      700 + half(bottom),
      bottom,
      700 - half(bottom),
      bottom,
    );
  tower("#f4efe6", 206, 412);
  tower("#e2574c", 252, 300);
  tower("#e2574c", 346, 394);
  fill("#0a1730", 656, 196, 744, 196, 744, 208, 656, 208);
  fill("#0a1730", 670, 146, 730, 146, 730, 196, 670, 196);
  fill("#ffe9a8", 678, 154, 722, 154, 722, 190, 678, 190);
  fill("#e2574c", 660, 146, 676, 122, 700, 108, 724, 122, 740, 146);
  wave(
    mix([
      [56, 38, 70],
      [10, 24, 52],
      [8, 19, 43],
      [30, 38, 78],
      [80, 66, 112],
    ]),
    484,
    7,
    70,
    1.5,
  );
}

prepareBrowser();
const browser = await chromium.launch({ executablePath: browserPath, headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(`<canvas width="${WIDTH}" height="${HEIGHT}"></canvas>`);
  await page.addScriptTag({ content: `const __name = (f) => f; window.draw = ${draw.toString()}` });
  const encoder = spawn(
    "ffmpeg",
    `-y -loglevel error -f image2pipe -framerate ${RATE} -c:v png -i - -c:v libvpx-vp9 -pix_fmt yuv420p -crf 54 -b:v 0 -g ${RATE * 5} -deadline good -cpu-used 1 -row-mt 1`
      .split(" ")
      .concat(OUT),
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  for (let frame = 0; frame < SECONDS * RATE; frame += 1) {
    const png = await page.evaluate<string>(`(() => {
      const canvas = document.querySelector("canvas");
      draw(canvas.getContext("2d"), ${frame / (SECONDS * RATE)}, ${frame / RATE});
      return canvas.toDataURL("image/png").split(",")[1];
    })()`);
    if (!encoder.stdin.write(Buffer.from(png, "base64"))) {
      await once(encoder.stdin, "drain");
    }
  }
  encoder.stdin.end();
  await once(encoder, "close");
} finally {
  await browser.close();
}
