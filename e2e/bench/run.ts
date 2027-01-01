import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { chromium, type Browser, type CDPSession } from "@playwright/test";
import { build } from "vite-plus";

import prepareBrowser, { browserPath } from "../browser.ts";
import { type BenchResult, type Person } from "./session.ts";
import { SITES } from "./sites.ts";

/**
 * Compares how well versions of the agent get people to what they want, on snapshots of real pages.
 *
 *   vpx e2e/bench/run.ts --capture        save the pages again (needs the network)
 *   vpx e2e/bench/run.ts                  the working tree
 *   vpx e2e/bench/run.ts --ref ff5620d    also an earlier commit, for comparison
 *   vpx e2e/bench/run.ts --person stick12,aim12   with a stick that is off by 12 degrees, its angle
 *                                    ignored or listened to, in place of a D-pad (dpad). thumb12: listened to, but
 *                                    meant as one of four directions
 *   vpx e2e/bench/run.ts --only github    pages whose name contains this
 *   vpx e2e/bench/run.ts --thorough       three times as many trips
 *   vpx e2e/bench/run.ts --seeds 51,52    other trips, for a verdict on what was chosen by the usual ones
 *   vpx e2e/bench/run.ts --profile        also what each function costs per press
 *
 * Every trip, press by press, is in .temp/bench/result-<version>.json.
 */

const root = fileURLToPath(new URL("../../", import.meta.url));
const temp = path.join(root, ".temp/bench");
/** Another checkout can use pages saved here, which are too big and not ours to commit. */
const pagesDir = process.env["BENCH_PAGES"] ?? path.join(temp, "pages");
const here = fileURLToPath(new URL(".", import.meta.url));
const VIEWPORT = { width: 1280, height: 800 };
const TRIPS = 24;
/** One round of trips tells versions apart. More rounds are for close calls and for the record. */
const SEEDS =
  option("seeds")?.split(",").map(Number) ??
  (process.argv.includes("--thorough") ? [1, 2, 3] : [1]);
/** Pages at once, with room left so that timings stay comparable. */
const AT_ONCE = Math.max(2, Math.floor(os.availableParallelism() * 0.6));
/** A page that takes longer than this is reported rather than waited for. */
const PAGE_LIMIT_MS = 45_000;

const isProfiling = process.argv.includes("--profile");

function option(name: string): string | undefined {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? undefined : process.argv[at + 1];
}

/** The source of an earlier commit, without touching the working tree. */
function sourceAt(ref: string): string {
  const dir = path.join(temp, `src-${ref}`);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    const tar = execFileSync("git", ["archive", ref, "src"], { cwd: root, maxBuffer: 1e9 });
    execFileSync("tar", ["-x", "-C", dir], { input: tar });
  }
  return path.join(dir, "src");
}

async function bundle(src: string, name: string): Promise<string> {
  const outDir = path.join(temp, `bundle-${name}`);
  await build({
    configFile: false,
    logLevel: "error",
    root,
    publicDir: false,
    resolve: { alias: [{ find: /^\.\.\/\.\.\/src\/agent/, replacement: path.join(src, "agent") }] },
    define: { IS_FIREFOX: "false" },
    mode: "production",
    build: {
      outDir,
      emptyOutDir: true,
      minify: false,
      lib: {
        entry: path.join(here, "entry.ts"),
        formats: ["iife"],
        name: "Bench",
        fileName: () => "bench.js",
      },
    },
  });
  return fs.readFileSync(path.join(outDir, "bench.js"), "utf8");
}

/** Runs jobs side by side, a few at a time, and answers in their order. */
async function pool<T, R>(
  jobs: readonly T[],
  size: number,
  work: (job: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  const queue = [...jobs.entries()];
  const worker = async (): Promise<void> => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      results[next[0]] = await work(next[1]);
    }
  };
  await Promise.all(Array.from({ length: size }, worker));
  return results;
}

async function capture(browser: Browser, only: string): Promise<void> {
  fs.mkdirSync(pagesDir, { recursive: true });
  const sites = Object.entries(SITES).filter(([name]) => name.includes(only));
  // More than two at once, and pages arrive half finished.
  await pool(sites, 2, async ([name, url]) => {
    const context = await browser.newContext({ viewport: VIEWPORT, locale: "en-US" });
    const page = await context.newPage();
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      // Lists that load as they are scrolled to.
      for (let step = 0; step < 4; step += 1) {
        await page.mouse.wheel(0, 700);
        await page.waitForTimeout(350);
      }
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(500);
      const links = await page.locator("a[href], button").count();
      const cdp = await context.newCDPSession(page);
      const { data } = await cdp.send("Page.captureSnapshot", { format: "mhtml" });
      if (links < 12) {
        console.log(`${name}: only ${links} links, skipped`);
        return;
      }
      fs.writeFileSync(path.join(pagesDir, `${name}.mhtml`), data);
      console.log(`${name}: ${links} links, ${Math.round(data.length / 1024)} kB`);
    } catch (error) {
      console.log(`${name}: ${String(error).split("\n")[0]}`);
    } finally {
      await context.close();
    }
  });
}

/** Enough of the extension API for the agent, which only uses it to look into closed shadow roots. */
const STUB = `globalThis.chrome = {
  dom: { openOrClosedShadowRoot: (element) => element.shadowRoot },
  runtime: { sendMessage: () => Promise.resolve(null), onMessage: { addListener() {} } },
  storage: { onChanged: { addListener() {} } },
};`;

type Profile = Awaited<ReturnType<typeof stopProfiler>>;
const stopProfiler = async (cdp: CDPSession) => (await cdp.send("Profiler.stop")).profile;

/** Time spent in each function, what it calls included, and by itself. */
const costs = new Map<string, { total: number; own: number }>();
let profiledMoves = 0;

/** Adds up a CPU profile by function name. Recursion counts once, at its outermost call. */
function tally({ nodes, samples = [], timeDeltas = [] }: Profile): void {
  const own = new Map<number, number>();
  for (const [at, id] of samples.entries()) {
    own.set(id, (own.get(id) ?? 0) + (timeDeltas[at] ?? 0) / 1000);
  }
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const visit = (id: number, open: ReadonlySet<string>): number => {
    const node = byId.get(id);
    const name = node?.callFrame.functionName || "(anonymous)";
    const self = own.get(id) ?? 0;
    const inner = new Set([...open, name]);
    const total = (node?.children ?? []).reduce((sum, child) => sum + visit(child, inner), self);
    const cost = costs.get(name) ?? { total: 0, own: 0 };
    costs.set(name, { total: cost.total + (open.has(name) ? 0 : total), own: cost.own + self });
    return total;
  };
  const [first] = nodes;
  if (first) {
    visit(first.id, new Set());
  }
}

/** `aim12`: what they hold, and by how many degrees they miss with it. */
function personFrom(text: string): Person {
  const [, uses, error] = /^(dpad|stick|aim|thumb)(\d*)$/.exec(text) ?? [];
  if (uses !== "dpad" && uses !== "stick" && uses !== "aim" && uses !== "thumb") {
    throw new Error(`Nobody holds a ${text}`);
  }
  return { uses, error: Number(error) };
}

async function measure(
  browser: Browser,
  file: string,
  script: string,
  person: Person,
): Promise<BenchResult[]> {
  const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    await page.goto(pathToFileURL(file).href, { waitUntil: "load", timeout: 60_000 });
    const cdp = await context.newCDPSession(page);
    const { frameTree } = await cdp.send("Page.getFrameTree");
    // A world of its own, as extensions have. Saved pages do not run scripts in theirs.
    const { executionContextId } = await cdp.send("Page.createIsolatedWorld", {
      frameId: frameTree.frame.id,
      worldName: "bench",
    });
    const evaluate = async (expression: string): Promise<unknown> => {
      const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", {
        contextId: executionContextId,
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (exceptionDetails) {
        throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      }
      return result.value;
    };
    await evaluate(STUB);
    // Their contents were not saved, so to a pad they would be traps.
    await evaluate(`for (const frame of document.querySelectorAll("iframe")) {
      let gone = frame;
      for (let at = frame; at && at !== document.body; at = at.parentElement) {
        if (getComputedStyle(at).position === "fixed") gone = at;
      }
      gone.remove();
    }`);
    if (await evaluate(`document.createElement("button").matches(":disabled")`)) {
      throw new Error("buttons are switched off on saved pages");
    }
    await evaluate(`${script};0`);
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("took too long")), PAGE_LIMIT_MS * SEEDS.length);
    });
    try {
      const results: BenchResult[] = [];
      if (isProfiling) {
        await cdp.send("Profiler.enable");
        await cdp.send("Profiler.start");
      }
      for (const seed of SEEDS) {
        const run = evaluate(`handheldBench(${seed}, ${TRIPS}, ${JSON.stringify(person)})`);
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- What session.ts returns.
        results.push((await Promise.race([run, late])) as BenchResult);
      }
      if (isProfiling) {
        tally(await stopProfiler(cdp));
        profiledMoves += results.reduce((sum, { moves }) => sum + moves, 0);
      }
      return results;
    } finally {
      clearTimeout(timer);
    }
  } finally {
    await context.close();
  }
}

function merge(results: BenchResult[]): BenchResult {
  const sum = (key: Exclude<keyof BenchResult, "times" | "journeys">): number =>
    results.reduce((total, result) => total + result[key], 0);
  return {
    trips: sum("trips"),
    arrived: sum("arrived"),
    presses: sum("presses"),
    moves: sum("moves"),
    deadEnds: sum("deadEnds"),
    backwards: sum("backwards"),
    skipped: sum("skipped"),
    surprises: sum("surprises"),
    diagonals: sum("diagonals"),
    straightened: sum("straightened"),
    landings: sum("landings"),
    reversals: sum("reversals"),
    reversed: sum("reversed"),
    clickable: Math.max(...results.map(({ clickable }) => clickable)),
    times: results.flatMap(({ times }) => times),
    journeys: results.flatMap(({ journeys }) => journeys),
  };
}

function row(name: string, result: BenchResult): Record<string, string> {
  const percent = (part: number, whole: number): string =>
    whole === 0 ? "-" : `${((part / whole) * 100).toFixed(1)}%`;
  const sorted = result.times.toSorted((a, b) => a - b);
  const at = (share: number): string =>
    (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0).toFixed(1);
  return {
    page: name,
    arrived: percent(result.arrived, result.trips),
    presses: (result.presses / Math.max(1, result.arrived)).toFixed(2),
    "dead ends": percent(result.deadEnds, result.moves),
    skipped: percent(result.skipped, result.moves),
    backwards: percent(result.backwards, result.moves),
    surprises: percent(result.surprises, result.landings),
    straightened: percent(result.straightened, result.diagonals),
    "comes back": percent(result.reversed, result.reversals),
    "ms (half)": at(0.5),
    "ms (95%)": at(0.95),
  };
}

const sizeOf = (file: string): number => fs.statSync(path.join(pagesDir, file)).size;

prepareBrowser();
const only = option("only") ?? "";
const browser = await chromium.launch({
  executablePath: browserPath,
  headless: true,
  // Without this, every button and field on a saved page counts as disabled.
  args: ["--enable-features=MHTML_Improvements"],
});
try {
  if (process.argv.includes("--capture")) {
    await capture(browser, only);
  } else {
    const refs = (option("ref") ?? "").split(",").filter(Boolean);
    const people = (option("person") ?? "dpad").split(",");
    const sources = [
      ...refs.map((ref) => ({ name: ref, src: sourceAt(ref) })),
      ...(process.argv.includes("--no-current")
        ? []
        : [{ name: "current", src: path.join(root, "src") }]),
    ];
    const files = fs
      .readdirSync(pagesDir)
      .filter((file) => file.endsWith(".mhtml") && file.includes(only))
      // The largest first, so that none is left running alone at the end.
      .toSorted((a, b) => sizeOf(b) - sizeOf(a));
    const versions = sources.flatMap(({ name, src }) =>
      people.map((held) => ({
        name: held === "dpad" ? name : `${name}-${held}`,
        src,
        person: personFrom(held),
      })),
    );
    for (const { name, src, person } of versions) {
      const script = await bundle(src, name);
      const measured = await pool(files, AT_ONCE, async (file) => {
        try {
          return await measure(browser, path.join(pagesDir, file), script, person);
        } catch (error) {
          console.log(`${file}: ${String(error).slice(0, 300)}`);
          return [];
        }
      });
      const all: BenchResult[] = [];
      const rows: Record<string, string>[] = [];
      for (const [at, results] of measured.entries()) {
        if (results.length > 0) {
          const merged = merge(results);
          all.push(merged);
          rows.push(row(files[at]?.replace(".mhtml", "") ?? "", merged));
        }
      }
      const total = merge(all);
      console.log(`\n${name}`);
      console.table([...rows, row("ALL", total)]);
      if (isProfiling) {
        const perPress = (ms: number): string => (ms / profiledMoves).toFixed(2);
        console.table(
          [...costs]
            .toSorted(([, a], [, b]) => b.total - a.total)
            .slice(0, 60)
            .map(([title, cost]) => ({
              function: title,
              ms: perPress(cost.total),
              own: perPress(cost.own),
            })),
        );
        costs.clear();
        profiledMoves = 0;
      }
      fs.writeFileSync(
        path.join(temp, `result-${name}.json`),
        JSON.stringify(
          all.map(({ journeys }, index) => ({ page: rows[index], journeys })),
          null,
          2,
        ),
      );
    }
  }
} finally {
  await browser.close();
}
