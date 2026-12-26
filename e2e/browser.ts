import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const CACHE = fileURLToPath(new URL("../node_modules/.cache/handheld/", import.meta.url));

/** The full Chromium build. The headless shell cannot load extensions. */
const installed = chromium.executablePath();
const bundle = installed.split("/Contents/")[0] ?? "";
const isMac = process.platform === "darwin";

/**
 * On macOS even a headless Chromium registers as a normal app for a moment at launch, which makes
 * the Dock flicker. Tests use a copy marked as background-only, so nothing ever shows. The gentler
 * LSUIElement would stop it starting: Chromium takes that to mean it is one of its own helpers.
 */
export const browserPath = isMac
  ? path
      .join(CACHE, path.basename(path.dirname(path.dirname(bundle))), path.basename(installed))
      .concat(".app", installed.slice(bundle.length))
  : installed;

/** Playwright's global setup: runs once, before any worker starts a browser. */
export default function prepareBrowser(): void {
  if (!isMac || fs.existsSync(browserPath)) {
    return;
  }
  const copy = browserPath.split("/Contents/")[0] ?? "";
  const partial = `${copy}.partial`;
  fs.rmSync(CACHE, { recursive: true, force: true });
  // A clone on APFS: instant, and it takes no extra space.
  fs.cpSync(bundle, partial, {
    recursive: true,
    verbatimSymlinks: true,
    mode: fs.constants.COPYFILE_FICLONE,
  });
  execFileSync("plutil", [
    "-replace",
    "LSBackgroundOnly",
    "-bool",
    "true",
    path.join(partial, "Contents/Info.plist"),
  ]);
  fs.renameSync(partial, copy);
}
