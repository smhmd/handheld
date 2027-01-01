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
  // Beside the video's time, which goes on by itself.
  await expect.poll(() => pad.hud()).toMatch(/0:0[1-4] \/ 2:00/);
  await pad.tap("right", 2);
  await expect.poll(async () => (await state(page)).time).toBeGreaterThan(19);
  await pad.tap("left");
  await expect.poll(async () => (await state(page)).time).toBeLessThan(18);
  await pad.tap("a");
  await expect.poll(async () => (await state(page)).paused).toBe(true);
  await expect.poll(() => pad.hud()).toContain("Play");
  // Holding goes on seeking.
  const { time } = await state(page);
  await pad.down("right");
  await page.waitForTimeout(900);
  await pad.up("right");
  await expect.poll(async () => (await state(page)).time).toBeGreaterThan(time + 13);
  // The ring went into the video, and comes back out of it.
  const seen = pad.watchRing(500);
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
  const boxes = (await seen).filter((box) => box !== null);
  expect(boxes[0]?.height).toBeGreaterThan(100);
  expect(boxes.at(-1)?.height).toBeLessThan(60);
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
  context,
  frontTab,
  openTestPage,
  connectPad,
}) => {
  const other = await context.newPage();
  await other.goto("about:blank");
  const page = await openTestPage(site);
  const pad = await connectPad(page);
  await play(page, pad);
  await pad.tap("view");
  await expect.poll(async () => (await state(page)).full).toBe("shell");
  await expect.poll(() => pad.hud()).toContain("Exit full screen");
  // The bumpers are still the browser's, and the rest of the pad is the video's.
  const { time } = await state(page);
  await pad.tap("rb");
  await expect.poll(frontTab).not.toBe("Video");
  expect((await state(page)).time).toBeLessThan(time + 5);
  await page.bringToFront();
  await expect.poll(async () => (await state(page)).full).toBe("shell");
  await pad.sticks({ ry: 1 });
  await expect.poll(async () => (await state(page)).volume).toBeLessThan(0.7);
  await pad.sticks({});
  await pad.tap("r3");
  await expect.poll(() => page.evaluate("document.querySelector('video').muted")).toBe(true);
  // Pressed twice by accident, B still only leaves full screen.
  await pad.tap("b", 2);
  await expect.poll(async () => (await state(page)).full).toBeNull();
  await expect.poll(() => pad.hud()).toContain("Full screen");
  expect(await pad.hud()).toContain("Captions");
  // And in and out again, without having to find the video each time.
  for (const full of ["shell", null, "shell", null]) {
    await pad.tap("view");
    await expect.poll(async () => (await state(page)).full).toBe(full);
  }
  // Going on from the video as it is on the page, and not as it was in full screen.
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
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
  await expect.poll(() => pad.hud()).toContain("Back to video");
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
  await expect.poll(() => pad.hud()).not.toContain("Captions");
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
  await expect.poll(() => pad.hud()).toContain("Captions");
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
  await expect.poll(() => pad.hud()).toContain("Back to video");
  await expect(page.locator("#quality")).toBeFocused();
  // Down past the bottom of the controls exits the player and moves to #next below.
  await pad.tap("down");
  await expect(page.locator("#next")).toBeFocused();
  await expect.poll(() => pad.hud()).not.toContain("Back to video");
});

test("View goes to the page's video from anywhere, and back to the same place", async ({
  openTestPage,
  connectPad,
}) => {
  const comments = Array.from(
    { length: 12 },
    (_, i) => `<p style="height:120px"><a id="c${i}" href="#c${i}">Comment ${i}</a></p>`,
  ).join("");
  const page = await openTestPage(site.replace("</main>", `${comments}</main>`));
  await expect.poll(() => page.evaluate("document.querySelector('video').duration")).toBe(120);
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  await expect(page.locator("#next")).toBeFocused();
  // Far enough for the video to be out of sight.
  for (let press = 0; press < 20 && (await page.evaluate("scrollY < 700")); press += 1) {
    await pad.tap("down");
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(500);
  const place = () => page.evaluate(() => [document.activeElement?.id, Math.round(scrollY)]);
  const before = await place();
  expect(before[0]).toMatch(/^c\d/);
  await expect.poll(() => pad.hud()).toContain("Full screen");
  for (const button of ["b", "view"] as const) {
    await pad.tap("view");
    await expect.poll(async () => (await state(page)).full).toBe("shell");
    await expect.poll(() => pad.hud()).toContain("Exit full screen");
    expect(await pad.ring()).toBeNull();
    await pad.tap("right");
    await pad.tap(button);
    await expect.poll(async () => (await state(page)).full).toBeNull();
    await expect.poll(() => pad.ring()).not.toBeNull();
    await expect.poll(place).toEqual(before);
    expect(await pad.hud()).toContain("Search");
  }
  expect((await state(page)).time).toBe(20);
});

test("X does not turn on captions right after there was something to skip", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(
    site
      .replace(
        '<button id="full"',
        `<button aria-label="Captions" onclick="document.title='Captions'">CC</button><button id="skip" style="opacity:1">Skip intro</button><button id="full"`,
      )
      .replace("#bar:focus-within", "#bar"),
  );
  const pad = await connectPad(page);
  await play(page, pad);
  await expect.poll(() => pad.hud()).toContain("Skip intro");
  await page.evaluate("skip.remove()");
  await expect.poll(() => pad.hud()).not.toContain("Skip intro");
  await pad.tap("x");
  await page.waitForTimeout(1100);
  await expect(page).toHaveTitle("Video");
  await pad.tap("x");
  await expect(page).toHaveTitle("Captions");
});

test("buttons keep the meaning they were given, and the menu has what has no button", async ({
  context,
  extensionId: _,
  openTestPage,
  connectPad,
}) => {
  const [worker] = context.serviceWorkers();
  await worker?.evaluate(() =>
    chrome.storage.local.set({ settings: { taps: { x: "activate", a: "look-inside" } } }),
  );
  const page = await openTestPage(site);
  const pad = await connectPad(page);
  await expect.poll(() => page.evaluate("document.querySelector('video').duration")).toBe(120);
  await pad.tap("down");
  await pad.tap("x");
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await pad.tap("x");
  await expect.poll(async () => (await state(page)).paused).toBe(true);

  await pad.tap("menu");
  await expect.poll(() => pad.menuFocus()).toBe("Reload page");
  await pad.tap("down", 2);
  expect(await pad.menuFocus()).toBe("Speed");
  await pad.tap("right", 2);
  await expect.poll(() => pad.hud()).toContain("1.5×");
  expect(await page.evaluate("document.querySelector('video').playbackRate")).toBe(1.5);
  await pad.tap("b");
  // Beside a page, the right stick is the cursor.
  await pad.tap("r3");
  await expect.poll(() => pad.hud()).toContain("Right click");
  // Which full screen puts away.
  await pad.tap("view");
  await expect.poll(async () => (await state(page)).full).toBe("shell");
  await expect.poll(() => pad.hud()).toContain("Exit full screen");
  expect(await pad.hud()).not.toContain("Right click");
});

/** An opened post on x.com, in the sizes of a real one. */
const post = `<!doctype html><title>Post</title><style>body{margin:0}button{position:absolute;top:585px;height:27px;padding:0}#player{position:absolute;left:18px;top:4px;width:860px;height:486px;background:#000}video{width:100%;height:100%}</style>
  <div id="player"><video></video></div>${[
    ["reply", 25, 70],
    ["repost", 222, 73],
    ["like", 423, 59],
    ["bookmark", 624, 58],
    ["share", 822, 26],
  ]
    .map(
      ([id, left, width]) => `<button id="${id}" style="left:${left}px;width:${width}px"></button>`,
    )
    .join("")}${media}`;

for (const isPlaying of [false, true]) {
  test(`below a ${isPlaying ? "playing" : "still"} video, down, down-left and down-right lead to three buttons`, async ({
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage(post);
    const pad = await connectPad(page);
    if (isPlaying) {
      await play(page, pad);
    } else {
      await pad.tap("down");
    }
    for (const [x, id] of [
      [0, "like"],
      [-0.7, "repost"],
      [0.7, "bookmark"],
    ] as const) {
      await pad.tilt(x, x === 0 ? 1 : 0.7);
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe(id);
      // Back on the video, which takes the pad again.
      await pad.tap("up");
      await expect.poll(() => pad.hud()).toContain("Captions");
    }
  });
}
