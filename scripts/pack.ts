import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import pkg from "../package.json" with { type: "json" };

/**
 * Zips the last commit's source, then builds both extensions from that zip, so the source that
 * reviewers get always produces the files that were uploaded.
 */

function run(command: string, args: string[], cwd = process.cwd()): void {
  execFileSync(command, args, { cwd, stdio: ["ignore", "ignore", "inherit"] });
}

if (execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim() !== "") {
  throw new Error("Commit your changes first: only committed code is packed.");
}

const releaseDir = path.resolve("release");
fs.mkdirSync(releaseDir, { recursive: true });

function archivePath(name: string): string {
  const file = path.join(releaseDir, `${pkg.name}-${pkg.version}-${name}.zip`);
  fs.rmSync(file, { force: true });
  return file;
}

const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), "handheld-pack-"));
try {
  const source = archivePath("source");
  run("git", ["archive", "--format=zip", "-o", source, "HEAD"]);
  run("unzip", ["-q", source, "-d", buildDir]);
  run("vp", ["install", "--frozen-lockfile"], buildDir);
  run("vp", ["run", "build:release"], buildDir);
  for (const target of ["chrome", "firefox"]) {
    run("zip", ["-r", "-q", archivePath(target), "."], path.join(buildDir, "dist", target));
  }
} finally {
  fs.rmSync(buildDir, { recursive: true, force: true });
}

console.log(`Packed ${pkg.name} ${pkg.version} into release/: chrome, firefox and source.`);
