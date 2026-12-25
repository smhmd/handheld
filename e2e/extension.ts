import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { test as base, chromium, type BrowserContext, type Page } from "@playwright/test";

import { FakePad } from "./pad.ts";

const distDir = path.resolve(fileURLToPath(new URL("../dist", import.meta.url)));

interface ExtensionFixtures {
  context: BrowserContext;
  extensionId: string;
  /** Opens a local HTTP page with the given HTML so Chrome injects content scripts cleanly. */
  openTestPage: (html: string | Site) => Promise<Page>;
  /**
   * Title of the tab Chrome has in front. Pages cannot answer this: under Playwright every tab
   * reports itself visible and focused.
   */
  frontTab: () => Promise<string | undefined>;
  /** Connects a fake controller to a page. */
  connectPad: (page: Page) => Promise<FakePad>;
}

/** Pages by path. "/" is opened first. */
export type Site = Record<string, string>;

export const test = base.extend<ExtensionFixtures>({
  // oxlint-disable-next-line no-empty-pattern -- Playwright fixture signature requires destructuring.
  context: async ({}, provide) => {
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "pad-mode-e2e-"));
    const context = await chromium.launchPersistentContext(userDataDir, {
      channel: "chromium",
      args: [`--disable-extensions-except=${distDir}`, `--load-extension=${distDir}`],
    });
    try {
      await provide(context);
    } finally {
      await context.close();
      fs.rmSync(userDataDir, { recursive: true, force: true });
    }
  },

  extensionId: async ({ context }, provide) => {
    let [serviceWorker] = context.serviceWorkers();
    if (!serviceWorker) {
      serviceWorker = await context.waitForEvent("serviceworker");
    }
    const id = new URL(serviceWorker.url()).host;
    await provide(id);
  },

  frontTab: async ({ context, extensionId: _ }, provide) => {
    await provide(async () => {
      const [worker] = context.serviceWorkers();
      return worker?.evaluate(async () => {
        const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        return tab?.title;
      });
    });
  },

  connectPad: async ({ context }, provide) => {
    await provide((page) => FakePad.connect(context, page));
  },

  openTestPage: async ({ context }, provide) => {
    let site: Site = {};
    const server = http.createServer((req, res) => {
      const html = site[req.url ?? "/"];
      res.writeHead(html === undefined ? 404 : 200, {
        "content-type": "text/html; charset=utf-8",
        connection: "close",
      });
      res.end(html);
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });

    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Expected TCP server address");
    }
    const { port } = address;

    try {
      await provide(async (html) => {
        site = typeof html === "string" ? { "/": html } : html;
        const page = await context.newPage();
        await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
        return page;
      });
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  },
});

export { expect } from "@playwright/test";
