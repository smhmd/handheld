import { type Page } from "@playwright/test";

import { expect, test } from "./extension.ts";
import { media } from "./media.ts";
import { xPage } from "./x-page.ts";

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

test("the 9th video is two steps from the first, by stick or by D-pad", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(videos);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.flick("down", 2);
  expect(await active(page)).toBe("v8");
  await pad.tap("up", 2);
  expect(await active(page)).toBe("v0");
  await pad.tap("right");
  expect(await active(page)).toBe("v1");
  // The ring goes around the whole card.
  await page.waitForTimeout(300);
  expect((await pad.ring())?.height).toBeGreaterThan(190);
});

test("X looks inside a card, and B or walking out of it leaves", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(videos);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("right");
  await expect.poll(() => pad.hud()).toContain("More options");
  await pad.tap("x");
  expect(await active(page)).toBe("later1");
  await pad.tap("down");
  expect(["by1", "more1"]).toContain(await active(page));
  await pad.tap("b");
  expect(await active(page)).toBe("v1");
  await pad.tap("x");
  await pad.tap("down", 2);
  expect(await active(page)).toBe("v5");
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

test("scrolling to a video post focuses the post, and X then A plays it with the remote", async ({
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
  await expect.poll(() => active(page)).toBe("post5");
  await pad.tap("x");
  for (let press = 0; press < 4 && (await active(page)) !== "play5"; press += 1) {
    await pad.tap("down");
  }
  await expect.poll(() => active(page)).toBe("play5");
  await pad.tap("a");
  await expect
    .poll(() =>
      page.evaluate(() => document.querySelector<HTMLVideoElement>("#media5 video")?.paused),
    )
    .toBe(false);
  await expect.poll(() => pad.hud()).toContain("Pause");
});

test("inside a post, the poster is reached from anywhere below it", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(feed);
  const pad = await connectPad(page);
  await pad.tap("down", 3);
  expect(await active(page)).toBe("post2");
  await pad.tap("x");
  for (let press = 0; press < 6 && (await active(page)) !== "reply2"; press += 1) {
    await pad.tap("down");
  }
  expect(await active(page)).toBe("reply2");
  await pad.tap("up");
  expect(await active(page)).toBe("play2");
});

/** x.com's arrangement: the body has the overflow, but the window does the scrolling. */
const virtual = `<!doctype html><title>Virtual</title><style>html,body{height:100%;margin:0}body{overflow-y:scroll}
  #feed{position:relative;width:600px;margin:auto}.cell{position:absolute;width:100%}article{height:420px;border-bottom:1px solid;box-sizing:border-box}
  nav{position:sticky;top:0;float:left;width:150px}nav a{display:block;padding:8px}#drawer{position:fixed;right:0;bottom:0;width:260px;height:50px;background:#eee}</style>
  <nav><a href="#home" id="home">Home</a><a href="#explore">Explore</a></nav><div id="drawer"><button id="messages">Messages</button></div>
  <main><div id="feed"></div></main><script>const H=420,N=200;feed.style.minHeight=N*H+"px";
  function draw(){const from=Math.max(0,Math.floor(scrollY/H)-1),to=Math.min(N,from+5);for(const c of [...feed.children]){const i=+c.dataset.i;if(i<from||i>=to)c.remove()}
  for(let i=from;i<to;i++)if(!feed.querySelector('[data-i="'+i+'"]')){const c=document.createElement("div");c.className="cell";c.dataset.i=i;c.dataset.testid="cellInnerDiv";c.style.transform="translateY("+i*H+"px)";
  c.innerHTML='<article tabindex="0" role="article" id="p'+i+'"><a href="#u'+i+'">User '+i+'</a> <a href="#p'+i+'"><time>1h</time></a><p>Post '+i+'</p><div role="group"><button>Reply</button> <button>Like</button></div></article>';feed.append(c)}}
  addEventListener("scroll",draw);draw();</script>`;

test("down keeps going in a feed that only holds what is on screen", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(virtual);
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect.poll(() => active(page)).toBe("p0");
  const visited: (string | undefined)[] = [];
  for (let press = 0; press < 12; press += 1) {
    await pad.tap("down");
    await page.waitForTimeout(250);
    visited.push(await active(page));
  }
  expect(visited).toContain("p8");
  const lowest = Number(visited.at(-1)?.slice(1));
  await pad.tap("up", 3);
  await page.waitForTimeout(300);
  expect(Number((await active(page))?.slice(1))).toBeLessThan(lowest);
});

test("from a sidebar, down leads back into the page", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(virtual);
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  await pad.tap("left");
  await expect(page.locator("nav a:focus")).toHaveCount(1);
  await pad.tap("down", 3);
  await expect(page.locator("article:focus")).toHaveCount(1);
});

test("moving goes post by post and A opens the post itself", async ({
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

test("the ring glides through many positions", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(videos);
  const pad = await connectPad(page);
  await pad.tap("down");
  await page.waitForTimeout(300);
  const watching = pad.watchRing(500);
  await pad.flick("right");
  const boxes = (await watching).filter((box) => box !== null);
  const positions = boxes.map(({ x }) => Math.round(x));
  const distinct = new Set(positions);
  // The flight takes over a quarter of this time. Frames come half as often to save a battery.
  expect(distinct.size).toBeGreaterThan(Math.max(2, boxes.length / 6));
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

test("right from a story goes to its own links, not to the far corner", async ({
  openTestPage,
  connectPad,
}) => {
  const rows = Array.from(
    { length: 8 },
    (_, i) =>
      `<li style="display:flex;gap:12px;padding:6px"><a id="v${i}" href="#v${i}" title="Vote">^</a><a id="s${i}" href="/s${i}">Story number ${i} with a headline</a><a id="d${i}" href="/d${i}">site${i}.com</a></li>`,
  ).join("");
  const page = await openTestPage(
    `<!doctype html><title>List</title><style>ul{list-style:none;padding:0;width:700px}</style><header style="text-align:right"><a id="login" href="/login">Log in</a></header><main><ul>${rows}</ul></main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down", 3);
  const story = (await active(page))?.slice(1);
  await pad.tap("right");
  expect(await active(page)).toBe(`d${story}`);
  await pad.tap("left");
  expect(await active(page)).toBe(`s${story}`);
  await pad.tap("down");
  expect(await active(page)).toBe(`s${Number(story) + 1}`);
});

test("a story's separate line of links belongs to it, and can be reached", async ({
  openTestPage,
  connectPad,
}) => {
  const rows = Array.from(
    { length: 12 },
    (_, i) =>
      `<tr class="story"><td>${i + 1}.</td><td><a id="s${i}" href="/s${i}">Headline number ${i} of the day</a></td></tr><tr><td></td><td class="sub"><span>9 points by <a id="u${i}" href="/u${i}">someone</a> <a id="c${i}" href="/c${i}">12 comments</a></span></td></tr><tr class="gap" style="height:5px"></tr>`,
  ).join("");
  const page = await openTestPage(
    `<!doctype html><title>News</title><style>.sub{font-size:9px}</style><table width="700"><tbody>${rows}</tbody></table>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down", 5);
  // One press per story.
  expect(await active(page)).toBe("s4");
  await pad.tap("x");
  await pad.tap("right");
  expect(await active(page)).toBe("c4");
  await pad.tap("right", 2);
  expect(await active(page)).toBe("c4");
  await pad.tap("b");
  expect(await active(page)).toBe("s4");
});

test("text is read paragraph by paragraph, and A goes to the links in one", async ({
  openTestPage,
  connectPad,
}) => {
  const words = "Plain words that go on for a while to fill the line. ".repeat(6);
  const page =
    await openTestPage(`<!doctype html><title>Article</title><style>main{width:640px;font:16px/1.5 serif}</style>
    <nav><a href="/">Home</a> <a href="/n">News</a></nav><main><h1>Title</h1>
    <p>${words} <a id="a1" href="/a1">first</a> and <a id="a2" href="/a2">second</a> ${words}</p>
    <p>${words} <a id="b1" href="/b1">only</a></p><p>${words}</p><p><a id="c1" href="/c1">x</a> ${words} <a id="c2" href="/c2">y</a></p></main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect.poll(() => pad.hud()).toContain("Choose a link");
  expect((await pad.ring())?.width).toBeGreaterThan(600);
  await pad.tap("a");
  expect(await active(page)).toBe("a1");
  await pad.tap("right");
  expect(await active(page)).toBe("a2");
  await pad.tap("b");
  await pad.tap("down");
  expect(await active(page)).toBe("b1");
  await pad.tap("down");
  await expect.poll(async () => (await pad.ring())?.width ?? 0).toBeGreaterThan(600);
});

test("below something wide comes the first item, not the middle one", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(
    videos.replace(
      '<div id="grid">',
      '<p><a id="hero" href="/hero" style="display:block;height:120px;background:#abc">Featured</a></p><div id="grid">',
    ),
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("up");
  expect(await active(page)).toBe("hero");
  await page.reload();
  await page.waitForTimeout(400);
  await pad.tap("up");
  await pad.tap("down");
  expect(await active(page)).toBe("v0");
});

test("stepping out returns to the item itself, though its link got covered", async ({
  openTestPage,
  connectPad,
}) => {
  const item = (i: number) =>
    `<div class="item" style="height:160px;position:relative"><a id="t${i}" href="/t${i}" style="display:block;height:60px;margin-bottom:50px">Item ${i}</a><a id="by${i}" href="/by${i}">Author name ${i}</a> <button id="m${i}" onmouseenter="cover${i}.hidden=false">More</button><div id="cover${i}" hidden style="position:absolute;inset:-10px -10px 55px;background:#888"></div></div>`;
  const page = await openTestPage(
    `<!doctype html><title>Cover</title><main>${[0, 1, 2, 3].map(item).join("")}</main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("x");
  await pad.tap("right");
  expect(await active(page)).toBe("m0");
  await expect(page.locator("#cover0")).toBeVisible();
  await pad.tap("b");
  expect(await active(page)).toBe("t0");
});

test("rows below in a panel inside a clipped page are one press away", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>Panel</title><style>body{margin:0}#app{height:100vh;overflow:hidden}#scroll{height:100%;overflow:auto}
    .g{display:grid;grid-template-columns:repeat(4,200px);gap:20px;padding:20px}.c a{display:block;height:400px;background:#ccc}</style>
    <div id="app"><div id="scroll"><div class="g">${Array.from({ length: 16 }, (_, i) => `<div class="c"><a id="c${i}" href="/c${i}">C ${i}</a></div>`).join("")}</div></div></div>`);
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  expect(await active(page)).toBe("c4");
  await pad.tap("down");
  expect(await active(page)).toBe("c8");
});

test("the content is found though its element has no box of its own", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>Contents</title><div><a href="/ad" style="display:block;height:40px">A sponsor</a></div>
    <main style="display:contents"><h1>Title</h1><a id="first" href="/1" style="display:block;height:40px">First thing</a></main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("first");
});

test("a large item with a linked heading stays one stop", async ({ openTestPage, connectPad }) => {
  const story = (i: number): string => `<div class="story"><a href="#who${i}">Someone ${i}</a>
    <h2><a id="story${i}" href="#story${i}">Story ${i}</a></h2><a href="#tag${i}">#tag</a><p>Words.</p><button>Save</button></div>`;
  const page = await openTestPage(`<!doctype html><title>Stories</title>
    <style>body{margin:0}main{width:760px}.story{height:640px;border-bottom:1px solid}</style>
    <main>${[1, 2, 3, 4].map(story).join("")}</main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect(page.locator("#story1")).toBeFocused();
  for (const id of ["story2", "story3"]) {
    await expect(async () => {
      await pad.tap("down");
      await expect(page.locator(`#${id}`)).toBeFocused({ timeout: 400 });
    }).toPass({ intervals: [0, 0], timeout: 2000 });
  }
});

test("going back within a site returns to the item that was opened", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>List</title><main></main><script>
    const main = document.querySelector("main");
    const show = () => { main.innerHTML = location.search
      ? "<h1>Item</h1><p><a href='#more'>More</a></p>"
      : [1, 2, 3, 4, 5].map((i) => '<div class="row" style="height:90px"><a id="item' + i + '" href="?' + i + '">Item ' + i + ", " + Math.round(performance.now()) + ' ms ago</a> <button>Save</button></div>').join(""); };
    addEventListener("click", (event) => { const link = event.target.closest("a"); if (!link) return; event.preventDefault(); history.pushState(null, "", link.href); show(); });
    addEventListener("popstate", () => { main.innerHTML = ""; setTimeout(show, 700); });
    show();
  </script>`);
  const pad = await connectPad(page);
  await pad.tap("down", 3);
  await expect(page.locator("#item3")).toBeFocused();
  await pad.tap("a");
  await expect(page.locator("h1")).toBeVisible();
  await page.waitForTimeout(400);
  await pad.tap("b");
  await expect(page.locator("#item3")).toBeFocused();
  await expect.poll(() => pad.ring()).not.toBeNull();
});

test("on a page like x.com every post is one stop, long ones too, both ways", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(xPage);
  const pad = await connectPad(page);
  const visit = async (dir: "down" | "up", presses: number): Promise<string[]> => {
    const visited: string[] = [];
    for (let press = 0; press < presses; press += 1) {
      await pad.tap(dir);
      await page.waitForTimeout(250);
      const id = await page.evaluate(() => document.activeElement?.id ?? "");
      if (visited.at(-1) !== id) {
        visited.push(id);
      }
    }
    return visited;
  };
  const posts = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `post${i}`);
  const down = await visit("down", 9);
  expect(down.filter((id) => !id.startsWith("post"))).toEqual([]);
  expect(posts.slice(0, down.length)).toEqual(down);
  const up = await visit("up", 5);
  expect(up.filter((id) => !id.startsWith("post"))).toEqual([]);
});

test("down from a nested control inside a compose box moves on to the feed instead of looping", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>Compose</title><style>
    body { margin: 0; font: 15px sans-serif; }
    main { width: 600px; margin: 0 auto; }
    .cell { padding: 12px; border-bottom: 1px solid #ddd; }
    .compose { display: flex; gap: 12px; }
    .box { flex: 1; }
    .textbox { height: 28px; margin-bottom: 12px; }
    .bar { display: flex; gap: 12px; height: 40px; align-items: center; }
    article { height: 200px; }
  </style><main>
    <div class="cell compose">
      <a id="avatar" href="#simo" style="width:40px;height:40px;display:block">Simo</a>
      <div class="box">
        <div id="composer" class="textbox" role="textbox" tabindex="0" aria-label="Post text"></div>
        <div class="bar">
          <div class="tool"><button id="media">Add photos or video</button></div>
          <div class="tool"><button>GIF</button></div>
          <div class="tool"><button>Poll</button></div>
        </div>
      </div>
    </div>
    <div class="cell"><article><a id="post1" href="#1">First post</a></article></div>
    <div class="cell"><article><a id="post2" href="#2">Second post</a></article></div>
    <div class="cell"><article><a id="post3" href="#3">Third post</a></article></div>
  </main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  const seen: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    await pad.tap("down");
    seen.push((await active(page)) ?? "");
  }
  expect(seen).toContain("post1");
  expect(seen).toContain("post2");
});

test("in a story row, the headline wins over a numeric vote count on its left", async ({
  openTestPage,
  connectPad,
}) => {
  const rows = [1, 2, 3, 4]
    .map(
      (i) =>
        `<div class="story" style="display:flex;gap:12px;height:44px;align-items:center"><a id="vote${i}" href="#v${i}">${i * 17}</a><a id="story${i}" href="#s${i}">Story headline ${i}</a><a href="#c${i}">5 comments</a></div>`,
    )
    .join("");
  const page = await openTestPage(`<!doctype html><title>Stories</title><main>${rows}</main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("story1");
  await pad.tap("down");
  expect(await active(page)).toBe("story2");
});

test("activating a quoted post containing a video opens the quoted post instead of playing the video", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>Quote</title><style>
    body { margin: 0; font: 15px sans-serif; }
    main { width: 600px; margin: 0 auto; }
    article { padding: 12px; border-bottom: 1px solid #ddd; }
    .quote { border: 1px solid #ccc; padding: 10px; margin-top: 8px; cursor: pointer; }
    .media { position: relative; width: 520px; height: 280px; background: #123; }
    .media button { position: absolute; inset: 0; margin: auto; width: 50px; height: 50px; }
  </style><main>
    <article tabindex="0" role="article" id="p1">
      <a href="#u">Alice</a>
      <p style="margin:12px 0;height:60px">Look at this quoted video post with commentary above it.</p>
      <div id="quoted" role="link" tabindex="0" class="quote" onclick="document.title='Opened Quote'">
        <div>Bob @bob</div>
        <div class="media">
          <video muted style="width:100%;height:100%"></video>
          <button id="play" aria-label="Play this video" onclick="event.stopPropagation();document.title='Played Video'">▶</button>
        </div>
      </div>
    </article>
    <article tabindex="0" role="article" id="p2"><a href="#u2">Carol</a><div>Second post</div></article>
    <article tabindex="0" role="article" id="p3"><a href="#u3">Dave</a><div>Third post</div></article>
  </main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("p1");
  await pad.tap("x");
  for (let press = 0; press < 4 && (await active(page)) !== "quoted"; press += 1) {
    await pad.tap("down");
  }
  expect(await active(page)).toBe("quoted");
  await pad.tap("a");
  await expect(page).toHaveTitle("Opened Quote");
});

test("repeating shelves with heading links yield to their inner video cards", async ({
  openTestPage,
  connectPad,
}) => {
  const shelf = (s: number) =>
    `<section class="shelf" style="margin-bottom:24px">
      <h2><a id="shelf${s}" href="#s${s}">Shelf ${s}</a></h2>
      <div style="display:grid;grid-template-columns:repeat(3,240px);gap:16px">
        ${[0, 1, 2]
          .map(
            (v) =>
              `<div class="vid" style="height:160px;background:#eee"><a id="s${s}v${v}" href="#s${s}v${v}" style="display:block;height:120px">Video ${s}-${v}</a><button>More</button></div>`,
          )
          .join("")}
      </div>
    </section>`;
  const page = await openTestPage(
    `<!doctype html><title>Shelves</title><main>${[0, 1, 2].map(shelf).join("")}</main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("s0v0");
  await pad.tap("right");
  expect(await active(page)).toBe("s0v1");
  await pad.tap("down");
  expect(await active(page)).toBe("s1v1");
});

test("controls next to a list of cards are not lost when both are in one of several alike boxes", async ({
  openTestPage,
  connectPad,
}) => {
  const card = (i: number) =>
    `<div class="card" style="height:200px;background:#eee"><a id="c${i}" href="#c${i}" style="display:block;height:150px">Card ${i}</a><button>More</button></div>`;
  const page = await openTestPage(`<!doctype html><title>Boxes</title><style>body{margin:0}</style>
    <div class="box"><nav style="height:40px"><a id="deals" href="#deals" style="display:inline-block;height:40px">Deals</a></nav>
    <main style="display:grid;grid-template-columns:repeat(3,300px);gap:16px">${[0, 1, 2, 3, 4, 5].map(card).join("")}</main></div>
    <div class="box"><p>Words</p></div><div class="box"><p>Words</p></div>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("c0");
  await pad.tap("up");
  expect(await active(page)).toBe("deals");
});

test("stories the page marks as such are one stop each, though no two wrappers look alike", async ({
  openTestPage,
  connectPad,
}) => {
  const story = (i: number) => `<div class="order-${i}"><article style="display:flex;height:220px">
    <div style="width:420px"><h2><a href="#s${i}">Story ${i}</a></h2><a href="#c${i}">${i}0</a></div>
    <a href="#s${i}"><img alt="" style="display:block;width:220px;height:200px"></a></article></div>`;
  const page = await openTestPage(
    `<!doctype html><title>News</title><main>${[1, 2, 3, 4].map(story).join("")}</main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down", 3);
  expect(await page.evaluate(() => document.activeElement?.getAttribute("href"))).toBe("#s3");
});
