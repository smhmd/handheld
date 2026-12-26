# Handheld

See [README.md](README.md) for the repo layout and commands.

## Toolchain

Vite+ (`vp`) runs everything. `vp <name>` is a built-in, `vp run <name>` a `package.json` script: `vp dev` and `vp run dev` differ. `vpx <file>` runs a TypeScript file. Docs: `node_modules/vite-plus/docs`. If setup looks wrong, `vp env doctor`.

## Working here

- Let the checks teach the conventions: write, run `vp check`, fix what it reports.
- Run the tests when a change is done and leave `main` green (`vp run ready` is all of it); commits in between may be red.
- A test earns its place by failing when its behaviour breaks. Cut duplicated, hollow or structure-only tests.
- Throwaway files (logs, probes, browser profiles) go in `.temp/`, which git ignores; delete them when done. `.scratch/` is for tickets only.
- Commit straight to `main`, before and after anything you might revert. You don't need to wait for my approval. Uncommitting is cheap.
- E2E extension tests (`vp run test:e2e`) run headless Chromium with `dist/chrome/` loaded via `e2e/extension.ts` (`context`, `extensionId`, `openTestPage(html)`). Browsers must never show on screen, the macOS Dock included: launch them only through that fixture, which uses the background-only copy from `e2e/browser.ts`.

## Delegating

- Every subagent or side session starts cold, so start few: one for work on the same files, and follow-ups to the agent that has the context.
- Smallest capable model, medium effort: Sonnet or Haiku to read, search or make simple fixes; Opus for other code.
- Read only what the task touches. A brief names the files and what done looks like. Verify by reading the diff.

## Agent skills

### Issue tracker

Local markdown under `.scratch/<feature>/` (maps, specs, one file per issue). See `docs/agents/issue-tracker.md`.

### Triage labels

Default roles as `Status:` lines: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at the repo root (created lazily when needed). See `docs/agents/domain.md`.
