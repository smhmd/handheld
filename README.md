# Handheld

A Chrome extension for browsing any website with a controller, built first for handheld gaming PCs (Steam Deck, ROG Ally, Legion Go) and at home on a TV.

Pick up the pad and press anything: a focus ring appears and moves like it does on a console. Touch the mouse, screen or keyboard and it all disappears.

## Install

1. `vp install`, then `vp run build`.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and select `dist/chrome/`.

On a Steam Deck, use a Steam Input layout that sends gamepad input ("Gamepad with Mouse Trackpad"). In a keyboard-and-mouse layout the browser never sees a controller.

Browsers hide a controller until you press a button on it. The welcome page that opens after installing shows whether yours gets through, and what to try for your browser, system and controller if it does not. In short, for Firefox on a Mac: connect Xbox controllers over Bluetooth and PlayStation ones with a cable. It cannot read Switch controllers properly yet, so use Chrome, Edge or Brave for those.

## Controls

Names are Xbox ones. The prompts on screen follow your controller, and buttons can be changed in settings.

**A tap acts on the page. Holding acts on the browser.**

| Input                | Tap                                                           | Hold                       |
| -------------------- | ------------------------------------------------------------- | -------------------------- |
| D-pad, left stick    | Move between items, or controls                               | Repeats                    |
| Right stick, LT, RT  | Scroll, faster the further you push                           |                            |
| A                    | Open, select                                                  |                            |
| B                    | Close what is open, else go back                              | Close tab                  |
| X                    | Peek into an item, a row or a video, at its own small buttons | Open in new tab            |
| Y                    | Search, where the page has a search field                     | Tabs and bookmarks         |
| LB, RB               | Previous, next tab, always                                    |                            |
| View                 | The next part of the page, or on a video full screen          | New tab                    |
| Menu                 | Quick menu                                                    | Reopen closed tab          |
| Left stick, pressed  | Back to top, and down again                                   |                            |
| Right stick, pressed | Cursor, on and off                                            |                            |
| View + Menu          |                                                               | Disable or enable Handheld |

A button has one job. Where that makes no sense it is not on the bar and does nothing. The bar in the corner says what the buttons do where you are. For all of them, holds included, open the quick menu and choose **Controls**. Choosing a line there does it, so nothing has to be held. After the mouse or keyboard was used, the first press only shows where you are.

Moving goes from item to item: a video, a post, a story. To reach the small buttons on one, press X, or go sideways where nothing else is beside it. If there is no item that way, it takes any link or button that is, so a bump means there is nothing there. The left stick also goes diagonally, to the next row and one over. Turning back retraces your steps, and a shelf or sidebar you return to is where you left it.

With the cursor on, the left stick moves the cursor and the D-pad still moves focus, taking the cursor along.

In a video, A plays and pauses, left and right skip 10 seconds (hold to go faster), up and down lead back to the page, and X peeks at the player's own buttons, starting with Skip if there is one. View fills the screen, and View or B leaves it. In full screen the triggers rewind and fast forward, and the right stick is the volume. Captions, mute, speed and picture in picture are in the quick menu, and so is the page's video when you are somewhere else on the page.

On the on-screen keyboard, X deletes, Y is space, the right stick moves the text cursor, LT is shift, RT symbols and Menu is enter.

Handheld disables itself for cloud gaming and for games that fill the page. If it gets a page wrong, hold View + Menu to enable or disable it. The site stays that way.

## What it cannot do

Some sites keep controllers from their pages. In Chrome Handheld works there all the same, but a video has no sound until the page was clicked or touched once, and one that is embedded from another site cannot fill the screen. In Firefox such a page needs the mouse.

Browsers do not let extensions operate permission prompts, `alert()` boxes, file pickers or their own pages. On Chrome, `chrome://` pages still keep the bumpers (tabs), B (back, or held, close tab) and Menu or Y held (start page). On Firefox, browser pages (`about:*`) and `addons.mozilla.org` cannot be controlled at all, because Firefox does not expose gamepad input to background extension pages.

## Privacy

Nothing leaves the browser. See [PRIVACY.md](PRIVACY.md).

## Project structure

[CONTEXT.md](CONTEXT.md) defines the terms, and [docs/adr](docs/adr) explains the decisions.

- `src/session/`: the one place that knows what the controller does, for all pages. Taps, holds, which of them are the browser's.
- `src/pad/`: making sense of a controller's state. Presses, repeats, deadzone, button art (`vp run glyphs` compiles `src/pad/sprites/`).
- `src/agent/`: works one frame's document. Finds targets, moves focus, scrolls, clicks, types, drives players.
- `src/nav/`: where a press leads, as plain functions on boxes. What the page holds (`layout.ts`), and the next row (`move.ts`).
- `src/host/`: runs in the top frame. What a press means there, layers (keyboard, overlays, player, cursor), HUD. `controls.ts` says what every button does where.
- `src/content/`: starts the agent in every frame, and the host in the top one (`dist/content.js`).
- `src/page/`: runs in the page's own world. Notices games and hides the pad from pages (`dist/page.js`).
- `src/background/`: service worker. What is in front, tabs, history and bookmarks, messages between frames.
- `src/offscreen/`: where the session lives in Chrome. In Firefox it is in the background page.
- `src/overlays/`: quick menu, Controls list and launcher, in React and Base UI. The service worker injects them once a pad is in use (`dist/overlays.js`).
- `src/welcome/`: the first run, on the real engine. Its video comes from `vp run film`.
- `src/options/`, `src/popup/`: settings, in React, Base UI and Tailwind. `start.html` is the pad's new tab page.
- `src/controller/`: the drawing of the controller that these three share, and what it shows.
- `src/shared/`: settings, words for the actions, messages, spatial scoring, and what to try when a controller does nothing (`environment.ts`).
- `e2e/`: Playwright tests with a fake controller (`e2e/pad.ts`), a crawler that looks for dead ends (`e2e/crawl.ts`), and random input (`e2e/fuzz.spec.ts`). To search further: `FUZZ_SEEDS=100-160 vp run test:e2e fuzz`.

## Commands

```bash
vp install          # Install dependencies
vp run ready        # Run all checks, unit tests, and E2E tests
vp run dev          # Watch & rebuild dist/chrome/ on changes
vp run dev:ui       # Vite dev server with HMR for popup/options UI
vp run build        # Typecheck + production build into dist/chrome/ and dist/firefox/
vp check            # Format, lint, and typecheck
vp test --run       # Run unit tests (Vitest + happy-dom)
vp run test:e2e     # Build + run headless Chromium extension E2E tests
vp run build:release # Production build, as uploaded to the stores
vp run pack         # Zip both builds and their source into release/
```

Building needs Node 24 and [Vite+](https://viteplus.dev). To publish a new version, see [docs/releasing.md](docs/releasing.md).

## License

Copyright (C) 2026 smhmd. Licensed under the [GNU General Public License](LICENSE), version 3 or later.
