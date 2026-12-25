import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 15_000,
  reporter: [["line"]],
  use: {
    trace: "off",
    screenshot: "off",
    video: "off",
  },
});
