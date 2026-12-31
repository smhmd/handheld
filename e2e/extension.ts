import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  test as base,
  chromium,
  type BrowserContext,
  type Page,
  type Worker,
} from "@playwright/test";

import { type Button } from "../src/pad/buttons.ts";
import { browserPath } from "./browser.ts";
import { FakePad } from "./pad.ts";

const distDir = path.resolve(fileURLToPath(new URL("../dist/chrome", import.meta.url)));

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
  connectPad: (page: Page, held?: Button[]) => Promise<FakePad>;
}

/** Pages by path. "/" is opened first. */
export type Site = Record<string, string>;

interface WorkerFixtures {
  /** One browser per worker. Starting one for every test is slow, and visible on some systems. */
  sharedContext: BrowserContext;
}

async function serviceWorker(context: BrowserContext): Promise<Worker> {
  return context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
}

/** Installing opens the first run, which would come in front of whatever a test is looking at. */
async function closeWelcome(context: BrowserContext): Promise<void> {
  const isWelcome = (page: Page): boolean => page.url().endsWith("/welcome.html");
  const welcome =
    context.pages().find(isWelcome) ??
    (await context.waitForEvent("page", {
      predicate: (page) => page.waitForURL("**/welcome.html").then(() => true),
    }));
  await welcome.close();
}

/**
 * Whoever is at this computer may be using a real controller meanwhile, and every page sees it. On
 * our own pages it is taken away here, and on test pages by a header.
 */
async function hideRealPads(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    if (location.protocol !== "chrome-extension:") {
      return;
    }
    navigator.getGamepads = () => [];
    addEventListener(
      "gamepadconnected",
      (event) => {
        if (event.isTrusted) {
          event.stopImmediatePropagation();
        }
      },
      true,
    );
  });
}

/** Leaves the next test what a new profile would: one blank tab and nothing stored. */
async function reset(context: BrowserContext): Promise<void> {
  const blank = await context.newPage();
  await Promise.all(
    context
      .pages()
      .filter((page) => page !== blank)
      .map((page) => page.close()),
  );
  const worker = await serviceWorker(context);
  await worker.evaluate(async () => {
    // A closing page's last message may still be on its way, and would mark the pad as in use. On a
    // busy machine that takes a while, so this goes on until nothing has arrived for a moment.
    for (let isQuiet = false; !isQuiet;) {
      await Promise.all([chrome.storage.local.clear(), chrome.storage.session.clear()]);
      await new Promise((resolve) => {
        setTimeout(resolve, 80);
      });
      isQuiet = Object.keys(await chrome.storage.session.get()).length === 0;
    }
  });
}

export const test = base.extend<ExtensionFixtures, WorkerFixtures>({
  sharedContext: [
    // oxlint-disable-next-line no-empty-pattern -- Playwright fixture signature requires destructuring.
    async ({}, provide) => {
      const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "handheld-e2e-"));
      const context = await chromium.launchPersistentContext(userDataDir, {
        executablePath: browserPath,
        headless: true,
        args: [`--disable-extensions-except=${distDir}`, `--load-extension=${distDir}`],
      });
      try {
        await closeWelcome(context);
        await hideRealPads(context);
        await provide(context);
      } finally {
        await context.close();
        fs.rmSync(userDataDir, { recursive: true, force: true });
      }
    },
    { scope: "worker" },
  ],

  context: async ({ sharedContext }, provide) => {
    await provide(sharedContext);
    await reset(sharedContext);
  },

  extensionId: async ({ context }, provide) => {
    const id = new URL((await serviceWorker(context)).url()).host;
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
    await provide((page, held) => FakePad.connect(context, page, held));
  },

  openTestPage: async ({ context }, provide) => {
    let site: Site = {};
    const server = http.createServer((req, res) => {
      const html = site[req.url ?? "/"];
      const asksForPads = Object.values(site).some((page) => page.includes("getGamepads"));
      res.writeHead(html === undefined ? 404 : 200, {
        "content-type": "text/html; charset=utf-8",
        connection: "close",
        // Real controllers only. The fake one takes the place of what this forbids. Sites that ask
        // for the pad themselves have to be allowed to, in frames too.
        ...(asksForPads ? {} : { "permissions-policy": "gamepad=()" }),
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
