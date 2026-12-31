# Rebuild: navigation, controls, onboarding

Status: ready-for-human

Terms are in `CONTEXT.md`. Research behind this, with sources: `.temp/research/{navigation,gamepad-support,controls-and-onboarding}.md` in the main checkout (`/Users/me/Projects/handheld`), not committed.

## Why

- Navigation chooses greedily, per press, from one rectangle. Each surprise so far was answered with another exception (`OFF_ROW_PENALTY`, `BESIDE_PENALTY`, `DIVE_BONUS`, `nextRow`, `sidewaysOut`, `intoCard`). It has no idea that a page has columns, shelves and sidebars.
- Holds cannot be discovered. In video, B is not on the bar, and remapped buttons do not apply.
- There is no first run. Firefox on a Mac shows nothing at all with an Xbox cable, and the README's advice is wrong for PlayStation and Switch pads.

## Measured, before and after

`vpx e2e/bench/run.ts --thorough`, the same trips on 23 saved pages (before: ff5620d).

|        | arrived | presses | dead ends | passed over | backwards | turning back returns | ms, middle | ms, 95% |
| ------ | ------- | ------- | --------- | ----------- | --------- | -------------------- | ---------- | ------- |
| before | 97.5%   | 6.23    | 0.1%      | 1.6%        | 0.2%      | 94.1%                | 19.5       | 48.7    |
| after  | 98.7%   | 6.14    | 0.0%      | 0.8%        | 0.2%      | 98.8%                | 0.8        | 3.5     |

The aim of 99% was not reached. What is left is mostly links in running text on Wikipedia, IKEA's footer, and Verge's terms bar, which floats over an endless page and is reached with View.

## Decisions

1. Hierarchy first, geometry within it, and a check of the whole map. No engine we read checks that everything can be reached. Ours does.
2. The grammar of ADR 0006 and 0007 stays: tap acts on the page, hold on the browser, B undoes one level, bumpers are tabs while page chrome is visible.
3. Video is not a mode to enter and leave. It is what the pad does while a video is what you are looking at, and View goes between the two from anywhere.
4. Kept from before, on purpose: a page about one video is ready to seek at once and again on coming back to it; no ring around a film; a small menu holding only what has no button.
5. Rejected from the research: requiring A before a page's main video can be sought; a separate "peek" press in fullscreen; bumpers changing sections in the launcher.

## Tickets

- `issues/01-navigation.md`: `src/agent/`, `src/shared/geometry.ts`, `e2e/bench/`
- `issues/02-controls.md`: `src/host/`, `src/overlays/`, `src/offscreen/`, `src/agent/player.ts`
- `issues/03-onboarding.md`: `src/welcome/`, `src/options/`, `src/popup/`, `src/background/index.ts`, README

## Not verified

Needs a person: any of it in a real Firefox, with a real controller, or on live video sites. First of all an Xbox controller over Bluetooth in Firefox on a current Mac, which is the welcome page's main advice there. The advice also rests on Bugzilla reports read on 2026-12-31 and will age: `src/shared/environment.ts`.
