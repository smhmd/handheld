import { expect, test } from "./extension.ts";

test("content script injects on HTTP pages", async ({ openTestPage }) => {
  const page = await openTestPage("<!doctype html><html><body><button>Go</button></body></html>");
  await expect(page.locator("html")).toHaveAttribute("data-pad-mode", "loaded");
});

test("popup renders", async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.getByRole("heading", { name: "Pad Mode" })).toBeVisible();
});

test("options page renders", async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByRole("heading", { name: "Pad Mode Options" })).toBeVisible();
});
