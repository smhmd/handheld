import { type Page } from "@playwright/test";

import { expect, test } from "./extension.ts";
import { media } from "./media.ts";
import { type FakePad } from "./pad.ts";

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

test("the player is one target, with play and seek on the pad", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(site);
  const pad = await connectPad(page);
  await play(page, pad);
  expect(await pad.hud()).toContain("Pause");
  await pad.tap("right", 2);
  await expect.poll(async () => (await state(page)).time).toBeGreaterThan(19);
  await pad.tap("left");
  await expect.poll(async () => (await state(page)).time).toBeLessThan(18);
  await pad.tap("a");
  await expect.poll(async () => (await state(page)).paused).toBe(true);
  await expect.poll(() => pad.hud()).toContain("Play");
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
});

test("a page that is about a video opens the remote without a press", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage({
    "/": `<!doctype html><title>Browse</title><main><a id="watch" href="/watch">Watch it</a></main>`,
    "/watch": site.replace("</video>", "</video>").replace("<video>", "<video autoplay muted>"),
  });
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("a");
  await expect(page).toHaveTitle("Video");
  await expect.poll(() => pad.hud()).toContain("Pause");
  // Longer than a press counts as left over from the page before.
  await page.waitForTimeout(400);
  // Down goes on to the page below, and the remote stays closed until asked for.
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
  await page.waitForTimeout(700);
  expect(await pad.hud()).not.toContain("Pause");
});

test("a video its site hides until it plays can still be started", async ({
  openTestPage,
  connectPad,
}) => {
  // YouTube keeps the element far above its place until then.
  const page = await openTestPage(
    site.replace(
      "<video>",
      '<video style="position:absolute;top:-900px" onplay="this.style.top=0">',
    ),
  );
  const pad = await connectPad(page);
  await play(page, pad);
  await expect.poll(() => pad.hud()).toContain("Pause");
});

test("fullscreen uses the site's own button, and B leaves it", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(site);
  const pad = await connectPad(page);
  await play(page, pad);
  await pad.tap("view");
  await expect.poll(async () => (await state(page)).full).toBe("shell");
  await expect.poll(() => pad.hud()).toContain("Exit fullscreen");
  // In fullscreen the whole pad belongs to the video.
  await pad.tap("rb");
  await expect.poll(async () => (await state(page)).time).toBeGreaterThan(29);
  await pad.sticks({ ry: 1 });
  await expect.poll(async () => (await state(page)).volume).toBeLessThan(0.7);
  await pad.sticks({});
  await pad.tap("b");
  await expect.poll(async () => (await state(page)).full).toBeNull();
  // And in and out again, without having to find the video each time.
  for (const full of ["shell", null, "shell", null]) {
    await pad.tap("view");
    await expect.poll(async () => (await state(page)).full).toBe(full);
  }
});

test("down reaches the site's controls and B returns to the remote", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(site);
  const pad = await connectPad(page);
  await play(page, pad);
  await pad.tap("view");
  await expect.poll(async () => (await state(page)).full).toBe("shell");
  await pad.tap("down");
  await expect.poll(() => pad.hud()).toContain("Done");
  // The controls have faded out by now, and focusing one brings them back.
  await expect(page.locator("#quality")).toBeFocused();
  await pad.tap("a");
  await expect(page).toHaveTitle("Quality");
  await pad.tap("b");
  await pad.tap("a");
  await expect.poll(async () => (await state(page)).paused).toBe(true);
});

test("a page about a video is ready to seek before it plays, and again on coming back", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(site.replace("<main>", '<main><a href="#top">Top</a>'));
  await expect.poll(() => page.evaluate("document.querySelector('video').duration")).toBe(120);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("right");
  await expect.poll(async () => (await state(page)).time).toBe(10);
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
  await pad.tap("up");
  await pad.tap("right");
  await expect.poll(async () => (await state(page)).time).toBe(20);
  expect((await state(page)).paused).toBe(true);
  // B gives the pad back to the page, with focus on the player.
  await pad.tap("b");
  await expect.poll(() => pad.hud()).not.toContain("Fullscreen");
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
});

test("down from a video leads to what is below it, not beside it", async ({
  openTestPage,
  connectPad,
}) => {
  const aside = [1, 2, 3, 4, 5, 6]
    .map(
      (i) =>
        `<div class="side" style="height:140px"><a id="side${i}" href="#s${i}" style="display:block;height:90px">Side ${i}</a><button>More</button></div>`,
    )
    .join("");
  const page = await openTestPage(
    site
      .replace("</main>", "")
      .replace(
        "<main>",
        `<main style="position:absolute;left:830px;top:0;width:300px">${aside}</main>`,
      ),
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  // As on YouTube, where the video is not in the main part, focus started out beside it.
  await expect(page.locator("#side1")).toBeFocused();
  await expect.poll(() => pad.hud()).toContain("Fullscreen");
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
});

test("walking past non-fullscreen player controls leaves the player and moves onto the page", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(site);
  const pad = await connectPad(page);
  await play(page, pad);
  // Up enters the player's own controls (#quality / #full).
  await pad.tap("up");
  await expect.poll(() => pad.hud()).toContain("Done");
  await expect(page.locator("#quality")).toBeFocused();
  // Down past the bottom of the controls exits the player and moves to #next below.
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
  await expect.poll(() => pad.hud()).not.toContain("Done");
});
