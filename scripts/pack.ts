import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import pkg from "../package.json" with { type: "json" };

const TARGETS = ["chrome", "firefox"] as const;
const releaseDir = path.resolve("release");
fs.mkdirSync(releaseDir, { recursive: true });

for (const target of TARGETS) {
  const distDir = path.resolve("dist", target);
  if (!fs.existsSync(path.join(distDir, "manifest.json"))) {
    throw new Error(`dist/${target}/manifest.json not found. Run \`vp run build\` first.`);
  }
  const archiveName = `${pkg.name}-${pkg.version}-${target}.zip`;
  const archivePath = path.join(releaseDir, archiveName);
  fs.rmSync(archivePath, { force: true });
  execFileSync("zip", ["-r", "-q", archivePath, "."], { cwd: distDir });
  console.log(`Packed ${target}: ${path.relative(process.cwd(), archivePath)}`);
}
