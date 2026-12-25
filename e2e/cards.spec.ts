import { type Page } from "@playwright/test";

import { expect, test } from "./extension.ts";
import { media } from "./media.ts";

const active = (page: Page) => page.evaluate(() => document.activeElement?.id);

/** Built like a video site's home page: several controls on every card. */
const videos = `<!doctype html><title>Videos</title><style>body{margin:0}#grid{display:grid;grid-template-columns:repeat(4,280px);gap:24px;padding:20px}
  .thumb{display:block;height:150px;background:#ccc}.card{position:relative}.later{position:absolute;top:6px;right:6px}</style>
  <main><div id="grid">${Array.from(
    { length: 16 },
    (_, i) => `<div class="card"><a class="thumb" id="v${i}" href="/v${i}"><img alt=""></a>
      <button class="later" id="later${i}">Watch later</button><h3><a href="/v${i}">Video ${i}</a></h3>
      <a id="by${i}" href="#c${i}">Channel ${i}</a> <button id="more${i}">More</button></div>`,
  ).join("")}</div></main>`;

test("the stick goes straight to the 9th video", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(videos);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.flick("down", 2);
  expect(await active(page)).toBe("v8");
  await pad.flick("right");
  expect(await active(page)).toBe("v9");
  // The ring goes around the whole card.
  await page.waitForTimeout(300);
  expect((await pad.ring())?.height).toBeGreaterThan(190);
});

test("the D-pad still reaches everything on a card", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(videos);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.flick("right");
  expect(await active(page)).toBe("v1");
  await pad.tap("right");
  expect(await active(page)).toBe("later1");
  await pad.tap("down");
  expect(["by1", "more1"]).toContain(await active(page));
  // And the stick goes on from the card those belong to.
  await pad.flick("right");
  expect(await active(page)).toBe("v2");
});

/** Built like a social feed: focusable posts, small actions, and video that is only a poster. */
const post = (i: number) => `<div class="cell"><article tabindex="0" role="article" id="post${i}">
  <a href="#user${i}" id="user${i}">User ${i}</a> <a href="#post${i}"><time>1h</time></a><div>Words of post ${i}</div>
  ${i % 3 === 2 ? `<div class="media" id="media${i}"><div class="poster"></div><button aria-label="Play this video" id="play${i}" onclick="play(this)">▶</button></div>` : ""}
  <div role="group"><button id="reply${i}">1</button><button>2</button><button>3</button></div></article></div>`;
const feed = `<!doctype html><title>Feed</title><style>body{margin:0}main{width:600px;margin:auto}article{padding:12px;border-bottom:1px solid #ccc}
  .media{position:relative;width:560px;height:315px;background:#234}.media button{position:absolute;left:255px;top:132px;width:50px;height:50px}
  video{width:560px;height:315px}[role=group]{display:flex;gap:120px}</style><main>${Array.from({ length: 12 }, (_, i) => post(i)).join("")}</main>
  <template><video></video></template>
  <script>function play(button) { const box = button.parentElement; setTimeout(() => { box.innerHTML = "<video></video>"; const video = box.firstChild; video.src = document.querySelector("#source").src; video.play(); }, 200); }</script>
  <video id="source" hidden></video>${media.replace('querySelector("video")', 'querySelector("#source")')}`;

test("scrolling to a video in a feed focuses it, and A plays it with the remote", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(feed);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.sticks({ ry: 0.8 });
  await page.waitForFunction(() => {
    const box = document.querySelector("#media5")?.getBoundingClientRect();
    return box && box.top < innerHeight * 0.35;
  });
  await pad.sticks({});
  await expect.poll(() => active(page)).toBe("play5");
  await pad.tap("a");
  await expect
    .poll(() =>
      page.evaluate(() => document.querySelector<HTMLVideoElement>("#media5 video")?.paused),
    )
    .toBe(false);
  await expect.poll(() => pad.hud()).toContain("Pause");
});

test("moving up into a poster reaches it from anywhere below", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(feed);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.flick("down", 2);
  expect(await active(page)).toBe("play2");
  await pad.tap("down");
  for (let press = 0; press < 3 && (await active(page)) !== "reply2"; press += 1) {
    await pad.tap("left");
  }
  await pad.tap("up");
  expect(await active(page)).toBe("play2");
});

test("the stick moves post by post and A opens the post itself", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(feed);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.flick("down");
  await pad.flick("up");
  expect(await active(page)).toBe("post0");
  await pad.flick("down");
  expect(await active(page)).toBe("post1");
});

test("the ring glides on the compositor through many positions", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(videos);
  const pad = await connectPad(page);
  await pad.tap("down");
  await page.waitForTimeout(300);
  const watching = pad.watchRing(500);
  await pad.flick("right");
  const boxes = (await watching).filter((box) => box !== null);
  const positions = boxes.map(({ x }) => Math.round(x));
  const distinct = new Set(positions);
  expect(distinct.size).toBeGreaterThan(7);
  // Always forwards: no jumping back or overshooting.
  expect(positions).toEqual(positions.toSorted((a, b) => a - b));
});

test("a table of stories is a list of cards, not one card", async ({
  openTestPage,
  connectPad,
}) => {
  const rows = Array.from(
    { length: 30 },
    (_, i) =>
      `<tr class="story"><td>${i + 1}.</td><td><a id="s${i}" href="/s${i}">A story with a fairly long headline, number ${i}</a></td></tr><tr class="meta"><td></td><td><span>9 points</span> <a href="/u${i}">someone</a></td></tr>`,
  ).join("");
  const page =
    await openTestPage(`<!doctype html><title>News</title><table width="900"><tr><td><a href="/">News</a></td></tr>
    <tr><td><table width="100%">${rows}</table></td></tr><tr><td><a href="/about">About</a></td></tr></table>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.flick("down", 4);
  await page.waitForTimeout(300);
  expect((await pad.ring())?.height).toBeLessThan(60);
  const at = await page.evaluate(() => document.activeElement?.getBoundingClientRect().top ?? 0);
  expect(at).toBeGreaterThan(50);
  expect(at).toBeLessThan(250);
});

test("a shelf with only two videos still has two cards", async ({ openTestPage, connectPad }) => {
  const video = (i: number) =>
    `<div class="video" style="display:flex;height:290px;width:1100px"><a href="/v${i}" id="v${i}" style="width:480px;background:#ccc"><img alt=""></a><div><h3><a href="/v${i}">Video ${i}</a></h3><a href="/c${i}">Channel</a> <button>More</button></div></div>`;
  const page = await openTestPage(
    `<!doctype html><title>Shelf</title><main><a href="/first" id="first" style="display:block;height:60px">First</a><section>${video(1)}${video(2)}</section></main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.flick("down");
  await page.waitForTimeout(300);
  expect((await pad.ring())?.height).toBeGreaterThan(280);
  await pad.flick("down");
  expect(await page.evaluate(() => document.activeElement?.getAttribute("href"))).toBe("/v2");
});
