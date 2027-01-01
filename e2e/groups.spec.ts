import { type Page } from "@playwright/test";

import { expect, test } from "./extension.ts";
import { xPost } from "./x-page.ts";

const active = (page: Page) => page.evaluate(() => document.activeElement?.id);
const icon = '<svg width="20" height="20"></svg>';
const action = (id: string) =>
  `<yt-button-view-model class="b"><button id="${id}" aria-label="${id}" style="height:36px;min-width:60px">${icon}</button></yt-button-view-model>`;

/** What is under a video on YouTube, which saved pages lack: actions, and a description cut short. */
const watch = `<!doctype html><title>Watch</title><style>body{margin:0;font:14px/20px sans-serif}#top{display:flex;justify-content:space-between}#buttons{display:flex;gap:8px}</style>
  <main style="width:800px"><h1><a id="title" href="#t" style="display:block;height:40px">A film</a></h1>
  <div id="top"><a id="owner" href="#owner" style="height:40px;width:200px">Owner</a><ytd-menu-renderer id="menu"><div id="buttons">
  <segmented-like style="display:flex">${action("like")}${action("dislike")}</segmented-like>${action("share")}${action("save")}</div></ytd-menu-renderer></div>
  <div id="description" style="margin-top:12px;background:#eee"><span>What this film is about, in rather more words than fit here, so that most of them are left out. <a id="link" href="#link">a link</a></span>
  <span id="rest" hidden>And here is all the rest of it.</span><button id="expand" onclick="rest.hidden=false;this.remove()">...more</button></div>
  <a id="comment" href="#comment" style="display:block;height:60px;margin-top:20px">First comment</a></main>`;

test("a row of actions is one stop that X goes into, and it remembers which was used", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(watch);
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  expect(await active(page)).toBe("owner");
  await pad.tap("right");
  await page.waitForTimeout(300);
  expect((await pad.ring())?.width).toBeGreaterThan(240);
  // There is nothing to do to all of them at once.
  await pad.tap("a");
  await page.waitForTimeout(200);
  expect((await pad.ring())?.width).toBeGreaterThan(240);
  expect(await pad.hud()).not.toContain("Select");
  await pad.tap("x");
  expect(await active(page)).toBe("like");
  await pad.tap("right", 2);
  expect(await active(page)).toBe("share");
  await pad.tap("b");
  await page.waitForTimeout(300);
  expect((await pad.ring())?.width).toBeGreaterThan(240);
  await pad.tap("x");
  expect(await active(page)).toBe("share");
  // Up and down leave it.
  await pad.tap("down");
  expect(await active(page)).toBe("expand");
});

test("a text cut short is one stop, and A shows the rest of it", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(watch);
  const pad = await connectPad(page);
  await pad.tap("down", 3);
  expect(await active(page)).toBe("expand");
  await expect.poll(() => pad.hud()).toContain("Open");
  await page.waitForTimeout(300);
  expect((await pad.ring())?.width).toBeGreaterThan(790);
  await pad.tap("down");
  expect(await active(page)).toBe("comment");
  await pad.tap("up");
  await pad.tap("a");
  await expect(page.locator("#rest")).toBeVisible();
  // What is left of it still has focus once its button is gone.
  await expect.poll(() => active(page)).toBe("link");
});

test("a post that is open starts on its video, and A plays it", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(xPost);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("play0");
  await page.waitForTimeout(300);
  expect((await pad.ring())?.height).toBeGreaterThan(280);
  const seen: (string | undefined)[] = [];
  for (let press = 0; press < 4; press += 1) {
    await pad.tap("down");
    // A field gets the page's own focus only once it is typed in.
    const isField = (await pad.hud()).includes("Type");
    seen.push(isField ? "answer" : await active(page));
  }
  // Its parts one by one, its actions as one of them, and then the replies.
  expect(seen).toEqual(["time0", "reply0", "answer", "post1"]);
  await pad.tap("up", 4);
  expect(await active(page)).toBe("play0");
  await pad.tap("a");
  await expect(page).toHaveTitle("Played");
});

test("what people choose from directly is walked one by one: a header, filters, pages", async ({
  openTestPage,
  connectPad,
}) => {
  const row = (names: string[], inside = "") =>
    names
      .map(
        (name) => `<button id="${name}" style="height:36px;width:80px">${inside || name}</button>`,
      )
      .join(" ");
  const page = await openTestPage(`<!doctype html><title>Rows</title><style>body{margin:0}</style>
    <div style="height:50px">${row(["create", "alerts", "account"], icon)}</div>
    <main style="padding-top:200px"><div id="chips">${row(["all", "music", "games", "news"])}</div>
    <a id="item" href="#item" style="display:block;height:200px;margin:20px 0">Item</a>
    <div role="group">${row(["1", "2", "3", "4"])}</div></main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("all");
  await pad.tap("right");
  expect(await active(page)).toBe("music");
  await pad.tap("down", 2);
  expect(await active(page)).toMatch(/^[1-4]$/);
  const at = Number(await active(page));
  await pad.tap(at === 4 ? "left" : "right");
  expect(await active(page)).toBe(String(at === 4 ? 3 : at + 1));
  await pad.tap("up", 3);
  expect(["create", "alerts", "account"]).toContain(await active(page));
  await page.waitForTimeout(300);
  expect((await pad.ring())?.width).toBeLessThan(100);
});

test("the video of an opened post gets focus though it comes after the text", async ({
  openTestPage,
  connectPad,
}) => {
  const post = (i: number) =>
    `<article style="height:120px"><a id="who${i}" href="/who${i}">Someone ${i}</a> <a class="go" id="open${i}" href="/who${i}/status/${i}" style="display:block;height:60px"><time>1h</time></a></article>`;
  const page =
    await openTestPage(`<!doctype html><title>Feed</title><main>${[1, 2, 3].map(post).join("")}</main><script>
    const main = document.querySelector("main");
    addEventListener("click", (event) => {
      const link = event.target.closest(".go");
      if (!link) return;
      event.preventDefault();
      history.pushState(null, "", link.href);
      main.innerHTML = '<article><a id="name" href="/who" style="display:block;height:40px">Someone</a><p>Words</p><div id="media"></div><a href="' + link.href + '"><time>9:41</time></a></article>';
      setTimeout(() => { media.innerHTML = '<div style="position:relative;width:500px;height:280px;background:#123"><button id="play" aria-label="Play this video" style="position:absolute;left:220px;top:110px;width:60px;height:60px">▶</button></div>'; }, 1200);
    });
  </script>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await page.locator(".go:focus, #who1:focus").first().waitFor();
  if ((await active(page)) !== "open1") {
    await pad.tap("x");
  }
  await expect(page.locator("#open1")).toBeFocused();
  await pad.tap("a");
  await expect.poll(() => active(page)).toBe("name");
  await expect.poll(() => active(page)).toBe("play");
});
