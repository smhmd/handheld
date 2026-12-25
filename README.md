# Pad Mode

A Chrome extension for browsing any website with a controller, built first for handheld gaming PCs (Steam Deck, ROG Ally, Legion Go) and at home on a TV.

Pick up the pad and press anything: a focus ring appears and moves like it does on a console. Touch the mouse, screen or keyboard and it all disappears.

## Install

1. `vp install`, then `vp run build`.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and select `dist/`.
3. For voice typing, open Pad Mode's settings once and allow the microphone. Chrome's prompt needs touch or a mouse.

On a Steam Deck, use a Steam Input layout that sends gamepad input ("Gamepad with Mouse Trackpad"). In a keyboard-and-mouse layout Chrome never sees a controller.

## Controls

Names are Xbox ones. The prompts on screen follow your controller, and buttons can be changed in settings.

| Input             | On a page                                        | In a video                        | On the keyboard |
| ----------------- | ------------------------------------------------ | --------------------------------- | --------------- |
| D-pad, left stick | Move focus                                       | Seek 10 s, down for site controls | Move            |
| Right stick       | Scroll                                           | Volume                            |                 |
| A                 | Open, select                                     | Play, pause                       | Type            |
| B                 | Close what is open, else go back                 | Leave                             | Close           |
| X                 | Open link in background, or right-click          | Captions, or Skip when offered    | Delete          |
| Y                 | Search, addresses, tabs, bookmarks               | Fullscreen                        | Space           |
| LB, RB            | Previous, next tab                               | Seek 30 s                         | Move the caret  |
| LT, RT            | Scroll fast                                      | Scrub                             | Shift, symbols  |
| L3, R3            | Search this site, free cursor                    |                                   | Caps lock       |
| View              | Next part of the page                            |                                   | Voice           |
| Menu              | Quick menu                                       | Quick menu                        | Enter           |
| View + Menu, held | Give the controller to the page, or take it back |                                   |                 |

Games and cloud gaming get the controller automatically. If a page is judged wrongly, hold View + Menu; the choice is remembered for that site.

## What it cannot do

Chrome does not let extensions operate permission prompts, `alert()` boxes, file pickers or its own pages. On `chrome://` pages only the bumpers (tabs), B (close tab) and A, Y or Menu (start page) work.

## Privacy

Nothing leaves the browser, with one exception: voice typing uses Chrome's speech recognition, which may send audio to Google while it listens.

## Project structure

[CONTEXT.md](CONTEXT.md) defines the terms, and [docs/adr](docs/adr) explains the decisions.

- `src/pad/`: reading the controller. Presses, repeats, deadzone, glyphs. No DOM.
- `src/agent/`: works one frame's document. Finds targets, moves focus, scrolls, clicks, types, drives players.
- `src/host/`: runs in the top frame. Input loop, layers (keyboard, launcher, menu, player, cursor), HUD.
- `src/content/`: starts the agent in every frame, and the host in the top one (`dist/content.js`).
- `src/page/`: runs in the page's own world. Notices games and hides the pad from pages (`dist/page.js`).
- `src/background/`: service worker. Tabs, history and bookmarks, messages between frames.
- `src/offscreen/`: speech recognition, and reading the pad on browser pages.
- `src/options/`, `src/popup/`: settings, in React and Tailwind. `start.html` is the pad's new tab page.
- `src/shared/`: settings, messages, spatial scoring.
- `e2e/`: Playwright tests with a fake controller (`e2e/pad.ts`).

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
