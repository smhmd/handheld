import { type BrowserContext, type Page } from "@playwright/test";

import { BUTTONS } from "../src/pad/buttons.ts";
import { expect, FORBIDS_PADS, test } from "./extension.ts";
import { type FakePad } from "./pad.ts";

/** One controller, one session, and pages that come and go in front of it. */

const links = `<main><p><a id="one" href="#1">One</a></p><p><a id="two" href="#2">Two</a></p></main>`;
const simple = `<!doctype html><title>Page</title>${links}`;

const inWorker = <T>(context: BrowserContext, run: () => T | Promise<T>): Promise<T> => {
  const [worker] = context.serviceWorkers();
  if (!worker) {
    throw new Error("The extension is not running");
  }
  return worker.evaluate(run);
};

async function named(context: BrowserContext, url: string, name: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(url);
  await page.evaluate((title) => {
    document.title = title;
  }, name);
  return page;
}

const cursorShows = (pad: FakePad): Promise<boolean> =>
  pad.evaluate(`[...document.querySelectorAll("handheld-ui")]
    .some((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".cursor.on"))`);

test("a page whose site forbids controllers works like any other", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(
    `${FORBIDS_PADS}<title>Closed</title><style>main{height:3000px}</style>${links}<button id="go" onclick="document.title='Pressed'">Go</button>`,
  );
  const pad = await connectPad(page);
  const isForbidden = `(() => { try { navigator.getGamepads(); return false; } catch { return true; } })()`;
  expect(await pad.evaluate(isForbidden)).toBe(true);
  await pad.tap("down", 2);
  await expect(page.locator("#two")).toBeFocused();
  await pad.tap("a");
  await expect(page).toHaveURL(/#2$/);
  await pad.sticks({ ry: 1 });
  await page.waitForTimeout(300);
  await pad.sticks({});
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(50);
  await pad.tap("menu");
  await expect.poll(() => pad.menuFocus()).toBe("Reload page");
});

test("nine quick presses of LB move nine tabs, past pages that cannot answer", async ({
  context,
  frontTab,
  openTestPage,
  connectPad,
}) => {
  const first = await openTestPage(simple);
  await named(context, first.url(), "Tab 1");
  await (await context.newPage()).goto("chrome://version");
  await named(context, first.url(), "Tab 3");
  const stuck = await context.newPage();
  await stuck.route("**/never", () => {});
  void stuck.goto(`${first.url()}never`).catch(() => null);
  const last = await named(context, first.url(), "Tab 5");
  const pad = await connectPad(last);
  const count = await inWorker(context, async () => (await chrome.tabs.query({})).length);
  const index = () =>
    inWorker(context, async () => (await chrome.tabs.query({ active: true }))[0]?.index ?? -1);
  const from = await index();
  await pad.tap("lb", 9);
  await expect.poll(index).toBe((((from - 9) % count) + count) % count);
  await last.waitForTimeout(200);
  expect(await index()).toBe((((from - 9) % count) + count) % count);
  await last.bringToFront();
  await expect.poll(frontTab).toBe("Tab 5");
});

test("holding B closes tab after tab, with a ring for each, and letting go stops it", async ({
  context,
  frontTab,
  openTestPage,
  connectPad,
}) => {
  test.setTimeout(30_000);
  const first = await openTestPage(simple);
  const second = await named(context, first.url(), "Tab 1");
  const browserPage = await context.newPage();
  await browserPage.goto("chrome://version");
  const last = await named(context, first.url(), "Tab 3");
  const pad = await connectPad(last);
  const onSecond = await connectPad(second);
  await last.bringToFront();
  await expect.poll(frontTab).toBe("Tab 3");
  await pad.tap("down");
  const closed = [last, browserPage].map((page) => page.waitForEvent("close"));
  void pad.down("b");
  await Promise.all(closed);
  await expect.poll(() => onSecond.holdShown()).toContain("Close tab");
  await onSecond.up("b");
  await first.waitForTimeout(1500);
  expect(second.isClosed()).toBe(false);
  // Nor was letting go a tap, which would have gone back.
  await expect(second).toHaveTitle("Tab 1");
});

test("of two windows that show, only the one in front hears the controller", async ({
  context,
  openTestPage,
  connectPad,
}) => {
  const first = await openTestPage(simple);
  const opening = context.waitForEvent("page");
  const url = first.url();
  const [worker] = context.serviceWorkers();
  await worker?.evaluate((to) => chrome.windows.create({ url: to, focused: true }), url);
  const second = await opening;
  await second.waitForLoadState();
  const pad = await connectPad(second);
  await pad.tap("down", 2);
  await expect(second.locator("#two")).toBeFocused();
  expect(await first.evaluate(() => document.activeElement?.id)).toBe("");
});

test("nothing happens while no window of the browser is in front", async ({
  context,
  openTestPage,
  connectPad,
  reader,
}) => {
  const page = await openTestPage(simple);
  await named(context, page.url(), "Other");
  await page.bringToFront();
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect(page.locator("#one")).toBeFocused();
  const setState = (state: "minimized" | "normal") =>
    context.serviceWorkers()[0]?.evaluate(async (to) => {
      const [window] = await chrome.windows.getAll();
      await chrome.windows.update(window?.id ?? 0, {
        state: to,
      });
      await chrome.windows.update(window?.id ?? 0, { focused: to === "normal" });
    }, state);
  await setState("minimized");
  await page.waitForTimeout(300);
  // Headless Chromium does not say that it happened. The first movement finds out, such as this one.
  await pad.tap("up");
  await page.waitForTimeout(100);
  // From then on it is not even read.
  await reader.evaluate("globalThis.count = 0; globalThis.reads.push(() => { count += 1; })");
  await pad.tap("down");
  await pad.tap("rb");
  expect(await reader.evaluate("globalThis.count")).toBe(0);
  expect(await page.evaluate(() => document.activeElement?.id)).toBe("one");
  await pad.down("b");
  await setState("normal");
  // Playwright keeps from pages what a window that comes to the front would tell them.
  await page.evaluate(() => dispatchEvent(new Event("focus")));
  await page.waitForTimeout(1600);
  // Pressed before the browser was back, it is not meant for it.
  expect(page.isClosed()).toBe(false);
  await pad.up("b");
  await pad.tap("down");
  await expect(page.locator("#two")).toBeFocused();
});

test("the cursor stays on from tab to tab, until it is turned off", async ({
  context,
  frontTab,
  openTestPage,
  connectPad,
}) => {
  const first = await openTestPage(simple);
  const second = await named(context, first.url(), "Second");
  await first.bringToFront();
  const pad = await connectPad(first);
  const other = await connectPad(second);
  await expect.poll(frontTab).toBe("Page");
  await pad.tap("down");
  await pad.tap("r3");
  await expect.poll(() => cursorShows(pad)).toBe(true);
  await pad.tap("rb");
  await expect.poll(() => cursorShows(other)).toBe(true);
  await other.tap("r3");
  await expect.poll(() => cursorShows(other)).toBe(false);
  await other.tap("lb");
  await expect.poll(() => cursorShows(pad)).toBe(false);
});

test("on browser pages B goes back and Menu opens the start page, and what has nothing to do does nothing", async ({
  context,
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(simple);
  const pad = await connectPad(page);
  await page.goto("chrome://version");
  await page.waitForTimeout(200);
  await pad.tap("b");
  await expect(page).toHaveTitle("Page");
  await page.goto("chrome://version");
  await page.waitForTimeout(200);
  const count = context.pages().length;
  await pad.tap("a");
  await pad.tap("y");
  await page.waitForTimeout(300);
  expect(context.pages().length).toBe(count);
  const opened = context.waitForEvent("page");
  await pad.tap("menu");
  await expect(await opened).toHaveTitle("Start");
});

test("when the session has to start again, the page carries on where it was", async ({
  context,
  openTestPage,
  connectPad,
  reader,
}) => {
  const page = await openTestPage(simple);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("r3");
  await expect.poll(() => cursorShows(pad)).toBe(true);
  await inWorker(context, () => chrome.offscreen.closeDocument());
  await expect.poll(() => inWorker(context, () => chrome.offscreen.hasDocument())).toBe(true);
  await reader.evaluate("0");
  await pad.up("a");
  await page.waitForTimeout(200);
  expect(await cursorShows(pad)).toBe(true);
  // Not spent on waking it up.
  await pad.tap("r3");
  await expect.poll(() => cursorShows(pad)).toBe(false);
});

test("while the pad is in use a page goes on reading it, for the click that counts as", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(simple);
  const pad = await connectPad(page);
  await pad.evaluate(`(() => {
    const read = navigator.getGamepads.bind(navigator);
    globalThis.asked = 0;
    navigator.getGamepads = () => { globalThis.asked += 1; return read(); };
  })()`);
  await pad.tap("down");
  expect(await pad.evaluate("globalThis.asked")).toBeGreaterThan(3);
  await page.mouse.move(300, 300);
  await page.mouse.move(340, 330);
  await expect.poll(() => pad.ring()).toBeNull();
  const before = await pad.evaluate("globalThis.asked");
  await page.waitForTimeout(200);
  expect(await pad.evaluate("globalThis.asked")).toBe(before);
});

test("LB leaves a page that is busy with itself, and a worker that was asleep is no hurdle", async ({
  context,
  frontTab,
  openTestPage,
  connectPad,
  reader,
}) => {
  const first = await openTestPage(simple);
  const busy = await named(context, first.url(), "Busy");
  const pad = await connectPad(busy);
  await pad.tap("down");
  void busy
    .evaluate(() => {
      for (const end = Date.now() + 4000; Date.now() < end;);
    })
    .catch(() => null);
  await first.waitForTimeout(100);
  // Not through the pad's own ways, which ask the page.
  const lb = BUTTONS.indexOf("lb");
  await reader.evaluate(`(() => {
    const before = globalThis.fakePads;
    const pad = structuredClone(before[0]);
    pad.buttons[${lb}] = { pressed: true, touched: true, value: 1 };
    globalThis.fakePads = [pad];
    setTimeout(() => { globalThis.fakePads = before; }, 40);
  })()`);
  await expect.poll(frontTab, { timeout: 1500 }).toBe("Page");

  const browser = context.browser();
  const cdp = await browser?.newBrowserCDPSession();
  const workers = async () =>
    (await cdp?.send("Target.getTargets"))?.targetInfos.filter(
      ({ type }) => type === "service_worker",
    ) ?? [];
  const [worker] = await workers();
  await cdp?.send("Target.closeTarget", { targetId: worker?.targetId ?? "" });
  await expect.poll(async () => (await workers()).length).toBe(0);
  const onFirst = await connectPad(first);
  await onFirst.tap("rb");
  await expect.poll(async () => (context.serviceWorkers()[0] ? await frontTab() : "")).toBe("Busy");
});
