# Pad Mode

Bare-minimum Chrome Extension (Manifest V3) starter built with **Vite+**, **React 19**, **Tailwind CSS v4**, **TypeScript**, and **Playwright** E2E testing.

## Project Structure

- `src/manifest.ts` — Typed MV3 manifest (version synced with `package.json`), emitted to `dist/manifest.json`.
- `src/background/index.ts` — MV3 service worker (ESM → `dist/background.js`).
- `src/content/index.ts` — Content script (self-contained IIFE → `dist/content.js`).
- `src/popup/` & `src/options/` — React + Tailwind CSS UI entrypoints (`popup.html`, `options.html`).
- `src/styles.css` — Tailwind CSS v4 entrypoint (`@import "tailwindcss";`).
- `e2e/extension.ts` — Playwright fixture that loads `dist/` in headless Chromium and provides `extensionId` + `openTestPage(html)`.
- `e2e/smoke.spec.ts` — End-to-end smoke tests for content script injection, popup, and options.
- `scripts/pack.ts` — Zips `dist/` into `release/pad-mode-<version>.zip`.

## Commands

```bash
vp install          # Install dependencies
vp run ready        # Run all checks, unit tests, and E2E tests
vp run dev          # Watch & rebuild dist/ on changes
vp run dev:ui       # Vite dev server with HMR for popup/options UI
vp run build        # Typecheck + production build into dist/
vp check            # Format, lint, and typecheck
vp test --run       # Run unit tests (Vitest + happy-dom)
vp run test:e2e     # Build + run headless Chromium extension E2E tests
vp run pack         # Build and zip dist/ into release/
```

## Loading in Chrome

1. Run `vp run build` (or `vp run dev` for watch mode).
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `dist/`.
