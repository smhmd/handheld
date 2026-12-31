/** What the benchmark loads into a page. The bundler points `../../src/agent` at the version tested. */
import { Agent } from "../../src/agent/agent.ts";
import { type BenchResult, runSessions } from "./session.ts";

declare global {
  var handheldBench: (seed: number, trips: number) => Promise<BenchResult>;
}

let agent: Agent | null = null;
globalThis.handheldBench = (seed, trips) =>
  runSessions((agent ??= new Agent(() => {})), seed, trips);
