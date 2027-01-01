import { expect, test } from "./extension.ts";
import { media } from "./media.ts";
import { embed, redditPage, type RedditVideo } from "./reddit-page.ts";

/** What is on top of what hides a video: shadow roots, slots, a link over the post, a frame. */
const hidden: Record<string, RedditVideo> = {
  "in a closed shadow root": { isClosed: true, video: "" },
  "looping without sound": { video: "muted loop" },
  "in a frame": { isFrame: true },
};

for (const [name, options] of Object.entries(hidden)) {
  test(`a post's video ${name} is found, with the ring around it`, async ({
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage({ "/": redditPage(options), "/embed": embed });
    const pad = await connectPad(page);
    // The second post has the video. It opens as a whole, and X goes to the video in it.
    await pad.tap("down", 2);
    // At once, and not only after resting there.
    expect(await pad.hud()).toContain("Peek");
    await pad.tap("x");
    await expect.poll(() => pad.hud()).toContain("Play");
    if (!options.isFrame) {
      await expect.poll(async () => Math.round((await pad.ring())?.height ?? 0)).toBe(410);
      await pad.tap("a");
      await expect
        .poll(() => page.evaluate("!redditVideo.paused && !redditVideo.muted"))
        .toBe(true);
    }
  });
}

test("an opened post starts on its video, though a link to this very page lies over it all", async ({
  openTestPage,
  connectPad,
}) => {
  const path = "/r/x/comments/1/";
  const post = redditPage({ isClosed: true, video: "muted loop" }, true);
  const page = await openTestPage({ "/": post, [path]: post });
  await page.goto(new URL(path, page.url()).href);
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect.poll(async () => Math.round((await pad.ring())?.height ?? 0)).toBe(410);
  expect(await pad.hud()).toContain("Play");
  await pad.tap("down");
  // Around the buttons, and not all across the post they are in.
  await expect.poll(async () => Math.round((await pad.ring())?.width ?? 0)).toBeLessThan(300);
  await pad.tap("down");
  await expect(page.locator("#reply")).toBeFocused();
});

test("a silent loop behind a page's headline is decoration", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>Product</title><style>body{margin:0}</style>
    <div style="position:relative;height:500px"><video muted loop style="width:100%;height:100%"></video>
    <a id="buy" href="#b" style="position:absolute;left:40px;top:300px">Buy it now</a></div><a id="more" href="#m">More about it</a>${media}`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect(page.locator("#buy")).toBeFocused();
  await pad.tap("down");
  await expect(page.locator("#more")).toBeFocused();
  expect(await pad.hud()).not.toContain("Play");
});
