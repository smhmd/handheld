import { expect, test } from "./extension.ts";

test("a log started while a page is open has what was done on it", async ({
  context,
  extensionId,
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(
    `<!doctype html><title>Page</title><button>One</button><br><button>Two</button>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole("button", { name: "Record log" }).click();
  await expect(popup.getByRole("button", { name: /Stop & copy/ })).toBeVisible();
  await page.bringToFront();
  await pad.tap("down");
  const [worker] = context.serviceWorkers();
  await expect
    .poll(() =>
      worker?.evaluate(async () =>
        JSON.stringify((await chrome.storage.session.get("devLog"))["devLog"]),
      ),
    )
    .toContain("move down -> moved");
});
