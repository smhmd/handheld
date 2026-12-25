import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import pkg from "../package.json" with { type: "json" };

const distDir = path.resolve("dist");
const releaseDir = path.resolve("release");
const archiveName = `${pkg.name}-${pkg.version}.zip`;
const archivePath = path.join(releaseDir, archiveName);

if (!fs.existsSync(path.join(distDir, "manifest.json"))) {
  throw new Error("dist/manifest.json not found. Run `vp run build` first.");
}

fs.mkdirSync(releaseDir, { recursive: true });
fs.rmSync(archivePath, { force: true });

execFileSync("zip", ["-r", "-q", archivePath, "."], { cwd: distDir });
console.log(`Packed extension archive: ${path.relative(process.cwd(), archivePath)}`);
