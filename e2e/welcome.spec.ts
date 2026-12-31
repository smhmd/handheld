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

  await expect(title(page)).toContainText("to look inside");
  await expect(lighthouse).toBeFocused();
  await pad.tap("x");
  await expect(title(page)).toContainText("to step out");
  await pad.tap("b");

  await expect(title(page)).toContainText("to play");
  await expect.poll(() => pad.hud()).toContain("Play");
  await pad.tap("a");
  await expect(title(page)).toContainText("Skip with");
  await pad.tap("right");
  await expect(title(page)).toContainText("Fill the screen");
  await pad.tap("view");
  await expect(title(page)).toContainText("to come back");
  await pad.tap("view");

  await expect(title(page)).toContainText("Hold");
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
