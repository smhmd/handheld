import { type Page } from "@playwright/test";

import { expect, test } from "./extension.ts";

const title = (page: Page) => page.getByRole("heading", { level: 1 });

test("the first run, from the first press to browsing, by pad alone", async ({
  context,
  extensionId,
  connectPad,
}) => {
  test.setTimeout(40_000);
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/welcome.html`);
  await expect(title(page)).toHaveText("Press any button on your controller");
  const pad = await connectPad(page);

  // Every button can be tried here without doing what it does elsewhere.
  await pad.tap("rb");
  await expect(title(page)).toContainText("Got it");
  await pad.tap("b");
  await pad.tap("view");
  await expect(page.getByRole("button", { name: "✕ Continue" })).toBeVisible();
  await pad.tap("a");

  await expect(title(page)).toHaveText("Move to the lighthouse");
  await expect.poll(() => pad.ring()).not.toBeNull();
  const lighthouse = page.getByRole("link", { name: "Lighthouse" });
  await pad.tap("right", 2);
  await expect(lighthouse).toBeFocused();
  await expect(title(page)).toContainText("to open it");
  await pad.tap("a");
  await expect(title(page)).toContainText("to go back");
  await pad.tap("b");

  await expect(title(page)).toContainText("for more options");
  await expect(lighthouse).toBeFocused();
  await pad.tap("x");
  await expect(title(page)).toContainText("to go back to the picture");
  await pad.tap("b");

  await expect(title(page)).toContainText("to play");
  await expect.poll(() => pad.hud()).toContain("Play");
  await pad.tap("a");
  await expect(title(page)).toContainText("Skip with");
  await pad.tap("right");
  await expect(title(page)).toContainText("for full screen");
  await pad.tap("view");
  await expect(title(page)).toContainText("to exit full screen");
  await pad.tap("view");

  await expect(title(page)).toContainText("Hold");
  await expect.poll(() => pad.hud()).toContain("Search");
  // A tap is not what was asked for.
  await pad.tap("y");
  await expect.poll(() => pad.launcherText()).not.toBeNull();
  await pad.tap("b");
  await expect(page.getByText("That was a tap")).toBeVisible();
  await pad.hold("y");
  await expect.poll(() => pad.launcherText()).not.toBeNull();
  await pad.tap("b");

  await expect(title(page)).toHaveText("You're ready");
  await expect(page.getByRole("button", { name: "Start browsing" })).toBeFocused();
  await pad.tap("a");
  await expect(page).toHaveTitle("Start");
});

test("help is offered when nothing happens, and leaves by itself when a button arrives", async ({
  context,
  extensionId,
  connectPad,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/welcome.html`);
  const help = page.getByRole("button", { name: "Nothing happening?" });
  await expect(help).toBeHidden();
  await expect(help).toBeVisible({ timeout: 8000 });
  await help.click();
  await page.getByText("PlayStation", { exact: true }).click();
  await page.getByText("By Bluetooth", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pair it again" })).toBeVisible();
  const pad = await connectPad(page);
  await expect(page.getByRole("heading", { name: "Pair it again" })).toBeVisible();
  await pad.tap("lb");
  await expect(title(page)).toContainText("Got it");
});

test("the whole of it can be skipped by mouse", async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/welcome.html`);
  await page.getByRole("button", { name: "Skip this step" }).click();
  await page.getByRole("button", { name: "Skip this step" }).click();
  await expect(title(page)).toContainText("for more options");
  await page.getByRole("button", { name: "Skip all" }).click();
  await expect(title(page)).toHaveText("You're ready");
});

// That a real installation opens it is checked before any test runs, in extension.ts.
test("it opens on install, not on an update, and again when asked for", async ({
  context,
  extensionId,
}) => {
  expect(extensionId).not.toBe("");
  const welcomes = () => context.pages().filter((page) => page.url().includes("/welcome.html"));
  const [worker] = context.serviceWorkers();
  const dispatch = (reason: "install" | "update") =>
    // Chrome's events have `dispatch`, but it is not in their types.
    worker?.evaluate(`chrome.runtime.onInstalled.dispatch({ reason: "${reason}" })`);
  await dispatch("update");
  await context.pages()[0]?.waitForTimeout(500);
  expect(welcomes()).toHaveLength(0);
  await dispatch("install");
  await expect.poll(() => welcomes().length).toBe(1);

  // Asked for again, it starts over in the tab it already has.
  const [page] = welcomes();
  await page?.getByRole("button", { name: "Skip all" }).click();
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.getByRole("button", { name: "Set up again" }).click();
  await expect(page?.getByRole("heading", { level: 1 }) ?? options.locator("none")).toHaveText(
    "Press any button on your controller",
  );
  expect(welcomes()).toHaveLength(1);
});

test("the popup says whether Handheld is on for this site, and changes it", async ({
  context,
  extensionId,
  openTestPage,
}) => {
  await openTestPage("<!doctype html><title>Page</title>");
  const popup = await context.newPage();
  // Opened as a tab, it would find itself in front.
  await popup.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs);
    Object.assign(chrome.tabs, {
      query: async () => (await query({})).filter(({ url }) => url?.startsWith("http:")),
    });
  });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.getByText("Press a button on your controller")).toBeVisible();
  await expect(popup.getByRole("radio", { name: "Auto" })).toBeChecked();
  await popup.getByText("Off", { exact: true }).click();
  const [worker] = context.serviceWorkers();
  await expect
    .poll(() =>
      worker?.evaluate(async () => (await chrome.storage.local.get("settings"))["settings"]),
    )
    .toMatchObject({ sites: { "127.0.0.1": "off" } });
  await expect(popup.getByRole("radio", { name: "Off", exact: true })).toBeChecked();
});
