/** What the benchmark loads into a page. The bundler points `../../src/agent` at the version tested. */
import { Agent } from "../../src/agent/agent.ts";
import { type BenchResult, type Person, runSessions } from "./session.ts";

declare global {
  var handheldBench: (seed: number, trips: number, person?: Person) => Promise<BenchResult>;
}

let agent: Agent | null = null;
globalThis.handheldBench = (seed, trips, person) =>
  runSessions((agent ??= new Agent(() => {})), seed, trips, person);
