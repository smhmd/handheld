import { type Page } from "@playwright/test";

import { expect, test } from "./extension.ts";
import { type FakePad } from "./pad.ts";

/** Two minutes of silence. It plays in a <video>, with a real duration and seeking. */
const media = `<script>
  const rate = 8000, seconds = 120, size = rate * seconds;
  const view = new DataView(new ArrayBuffer(44 + size));
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + size, true); text(8, "WAVEfmt "); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true);
  view.setUint32(28, rate, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
  text(36, "data"); view.setUint32(40, size, true); new Uint8Array(view.buffer, 44).fill(128);
  document.querySelector("video").src = URL.createObjectURL(new Blob([view], { type: "audio/wav" }));
</script>`;

const site = `<!doctype html><title>Video</title><style>body{margin:0}#player{position:relative;width:800px;height:450px;background:#000}
  video{width:100%;height:100%}#bar{position:absolute;bottom:0;left:0;opacity:0}#bar:focus-within{opacity:1}</style>
  <main><div id="shell"><div id="player"><video></video><div id="bar"><button id="quality" onclick="document.title='Quality'">Quality</button>
  <button id="full" aria-label="Full screen" onclick="document.fullscreenElement?document.exitFullscreen():shell.requestFullscreen()">[]</button></div></div></div>
  <p><a id="next" href="#n">Next video</a></p></main>${media}`;

const state = (page: Page) =>
  page.evaluate(() => {
    const video = document.querySelector("video");
    return {
      paused: video?.paused,
      time: video?.currentTime ?? 0,
      volume: video?.volume ?? 0,
      full: document.fullscreenElement?.id ?? null,
    };
  });

async function play(page: Page, pad: FakePad): Promise<void> {
  await expect.poll(() => page.evaluate("document.querySelector('video').duration")).toBe(120);
  await pad.tap("down");
  await pad.tap("a");
  await expect.poll(async () => (await state(page)).paused).toBe(false);
}

test("the player is one target, with play, seek and volume on the pad", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(site);
  const pad = await connectPad(page);
  await play(page, pad);
  expect(await pad.hud()).toContain("2:00");
  await pad.tap("right", 2);
  await expect.poll(async () => (await state(page)).time).toBeGreaterThan(19);
  await pad.tap("rb");
  await expect.poll(async () => (await state(page)).time).toBeGreaterThan(49);
  await pad.tap("left");
  await expect.poll(async () => (await state(page)).time).toBeLessThan(45);
  await pad.sticks({ ry: 1 });
  await expect.poll(async () => (await state(page)).volume).toBeLessThan(0.7);
  await pad.sticks({});
  await pad.tap("a");
  await expect.poll(async () => (await state(page)).paused).toBe(true);
  await pad.tap("b");
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
});

test("fullscreen uses the site's own button, and B leaves it", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(site);
  const pad = await connectPad(page);
  await play(page, pad);
  await pad.tap("y");
  await expect.poll(async () => (await state(page)).full).toBe("shell");
  expect(await pad.hud()).toContain("Exit fullscreen");
  await pad.tap("b");
  await expect.poll(async () => (await state(page)).full).toBeNull();
  await expect.poll(() => pad.hud()).not.toContain("Exit fullscreen");
});

test("down reaches the site's controls and B returns to the remote", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(site);
  const pad = await connectPad(page);
  await play(page, pad);
  await pad.tap("y");
  await expect.poll(async () => (await state(page)).full).toBe("shell");
  await pad.tap("down");
  await expect.poll(() => pad.hud()).toContain("Done");
  // The controls have faded out by now, and focusing one brings them back.
  await expect(page.locator("#quality")).toBeFocused();
  await pad.tap("a");
  await expect(page).toHaveTitle("Quality");
  await pad.tap("b");
  await expect.poll(() => pad.hud()).toContain("Seek");
});
