import { type Locator } from "@playwright/test";

import { expect, test } from "./extension.ts";

const links = `<main><p><a id="one" href="#1">One</a></p><p><a id="two" href="#2">Two</a></p></main>`;

test("voice without permission says how to allow it", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(
    `<!doctype html><title>Voice</title><main><input aria-label="Name"></main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("a");
  await expect.poll(() => pad.keyboardIsOpen()).toBe(true);
  // View, then: service worker, offscreen document, recogniser, and all the way back.
  await pad.tap("view");
  await expect.poll(() => pad.hud()).toContain("Voice needs the microphone");
});

test("a game in an iframe gets the pad", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage({
    "/": `<!doctype html><title>Arcade</title>${links}<iframe src="/game" width="640" height="400"></iframe>`,
    "/game": `<!doctype html><script>(function loop() { navigator.getGamepads(); try { Gamepad.prototype.buttons; } catch {} requestAnimationFrame(loop); })();</script><canvas style="position:fixed;inset:0;width:100vw;height:100vh"></canvas>`,
  });
  const pad = await connectPad(page);
  await expect
    .poll(async () => {
      await pad.tap("a");
      return pad.hud();
    })
    .toContain("Controller goes to this page");
  expect(await pad.ring()).toBeNull();
});

test("View jumps between parts of the page", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(`<!doctype html><title>Parts</title>
    <header><a id="home" href="#h">Home</a></header>${links}<footer><a id="legal" href="#l">Legal</a></footer>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect(page.locator("#one")).toBeFocused();
  await pad.tap("view");
  await expect(page.locator("#legal")).toBeFocused();
  await pad.tap("view");
  await expect(page.locator("#home")).toBeFocused();
});

test("switching tabs with the pad shows focus on the other tab at once", async ({
  context,
  frontTab,
  openTestPage,
  connectPad,
}) => {
  const first = await openTestPage(`<!doctype html><title>Tab</title>${links}`);
  const second = await context.newPage();
  await second.goto(first.url());
  await second.evaluate(() => {
    document.title = "Other";
  });
  const secondPad = await connectPad(second);
  await secondPad.tap("down");
  await secondPad.tap("lb");
  await expect.poll(frontTab).toBe("Tab");
  // Playwright hides visibility changes from pages, so stand in for the event Chrome would send.
  await first.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(first.locator("#one")).toBeFocused();
});

test("settings can be changed with the pad and apply to open pages", async ({
  context,
  extensionId,
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>Page</title>${links}`);
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  const optionsPad = await connectPad(options);
  const focusOn = async (locator: Locator, dir: "up" | "down" | "left" | "right") => {
    for (let press = 0; press < 12; press += 1) {
      if (await locator.evaluate((element) => element.contains(document.activeElement))) {
        return;
      }
      await optionsPad.tap(dir);
    }
    throw new Error("The pad could not reach it");
  };

  // A list: open it, pick PlayStation.
  const symbols = options.getByRole("combobox", { name: "Button symbols" });
  await focusOn(symbols, "down");
  await optionsPad.tap("a");
  const playstation = options.getByRole("option", { name: "PlayStation" });
  await expect(playstation).toBeVisible();
  await options.waitForTimeout(500);
  await focusOn(playstation, "down");
  await optionsPad.tap("a");
  await expect(symbols).toContainText("PlayStation");

  // A switch, on another tab of the settings.
  await focusOn(options.getByRole("tablist"), "left");
  await focusOn(options.getByRole("tab", { name: "Controller" }), "up");
  await focusOn(options.getByRole("tab", { name: "Screen" }), "down");
  const sounds = options.getByRole("switch", { name: "Sounds" });
  await expect(sounds).not.toBeChecked();
  await optionsPad.tap("right");
  await focusOn(sounds, "down");
  await optionsPad.tap("a");
  await expect(sounds).toBeChecked();

  await page.bringToFront();
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect.poll(() => pad.hud()).toContain("✕");
});

test("a slider in settings moves with the pad", async ({ context, extensionId, connectPad }) => {
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  const pad = await connectPad(options);
  const slider = options.getByRole("slider", { name: "Scrolling" });
  const before = Number(await slider.inputValue());
  for (let press = 0; press < 14; press += 1) {
    if (await slider.evaluate((element) => element === document.activeElement)) {
      break;
    }
    await pad.tap("down");
  }
  await pad.tap("a");
  await pad.tap("right", 3);
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(before);
});

test("browser pages, where extensions cannot run, get rescue controls", async ({
  context,
  extensionId,
  openTestPage,
}) => {
  expect(extensionId).not.toBe("");
  await openTestPage("<!doctype html><title>Page</title>");
  const [worker] = context.serviceWorkers();
  const listening = () => worker?.evaluate(() => chrome.offscreen.hasDocument());
  await expect.poll(listening).toBe(false);
  const page = await context.newPage();
  await page.goto("chrome://version");
  await expect.poll(listening).toBe(true);
  await page.goto("about:blank");
  await expect.poll(listening).toBe(false);
});
