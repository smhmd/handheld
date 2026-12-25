import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/browser.ts",
  fullyParallel: true,
  workers: "60%",
  timeout: 15_000,
  expect: { timeout: 3_000 },
  reporter: [["line"]],
  use: {
    trace: "off",
    screenshot: "off",
    video: "off",
  },
});
