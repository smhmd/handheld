import { expect, test } from "./extension.ts";

/** Whatever a page does or fails to do, the next press works. */

test("a video that never loads does not keep the pad", async ({
  context,
  openTestPage,
  connectPad,
}) => {
  await context.route("**/never.mp4", () => {});
  const page = await openTestPage(
    `<!doctype html><title>Video</title><main><a id="above" href="#a">Above</a>
    <div style="width:640px;height:360px"><video src="/never.mp4" style="width:100%;height:100%"></video></div>
    <a id="below" href="#b">Below</a></main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect.poll(() => pad.hud()).toContain("Play");
  await pad.tap("a");
  await expect.poll(() => pad.hud()).toContain("Leave video");
  await pad.tap("down");
  await expect(page.locator("#below")).toBeFocused();
  await pad.tap("up");
  await expect.poll(() => pad.hud()).toContain("Play");
  await pad.tap("up");
  await expect(page.locator("#above")).toBeFocused();
});

test("a video without a source is started the way its site does", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(
    `<!doctype html><title>Waiting</title><main><div id="player" style="position:relative;width:640px;height:360px">
    <video style="width:100%;height:100%"></video><button aria-label="Play" style="position:absolute;left:280px;top:150px;width:80px;height:60px" onclick="document.title='Started'">▶</button></div>
    <a href="#b">Below</a></main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect.poll(() => pad.hud()).toContain("Play");
  await pad.tap("a");
  await expect(page).toHaveTitle("Started");
});

test("a frame that has stopped answering is left behind", async ({ openTestPage, connectPad }) => {
  test.setTimeout(30_000);
  const page = await openTestPage({
    "/": `<!doctype html><title>Page</title><main><a id="above" href="#a">Above</a><p><iframe id="frame" width="500" height="200"></iframe></p><a id="below" href="#b">Below</a></main>
      <script>frame.src = location.href.replace("127.0.0.1", "localhost") + "busy"</script>`,
    "/busy": `<!doctype html><button id="in" onclick="for (const end = Date.now() + 15000; Date.now() < end;);">Hang</button>`,
  });
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("frame");
  // Its own site runs in a process of its own, which is busy from now on.
  await pad.tap("x");
  await pad.tap("a");
  await pad.tap("down");
  await pad.tap("down");
  await expect(page.locator("#below")).toBeFocused({ timeout: 10_000 });
});
