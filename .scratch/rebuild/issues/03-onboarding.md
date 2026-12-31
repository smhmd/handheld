# 03 A first run that gets people browsing

Status: ready-for-human

## Goal

From installing to moving around a real page in under a minute, holding only the controller. Someone whose controller does not work learns why, and what to do about it, for their browser, system and controller.

## Welcome page (`welcome.html`, `src/welcome/`, React and Tailwind like settings)

Opens once, on `onInstalled` with reason `install`. Never on update. Can be reopened from the popup and settings (`TabAction` `welcome`). It loads `overlays.js` and `content.js` as `options.html` does, so the real ring, bar and engine run on it. Nothing is a mock-up: each step is finished by really doing it, watched through ordinary DOM events (focus, click, history, video).

1. **Press any button.** A large drawn controller, waiting. "Browsers hide controllers until you press something." After about 6 s without one, "Nothing happening?" offers help. Never say that no controller is connected: we cannot know.
2. **Got it.** Names the family, draws its buttons and lights each one pressed and each stick moved. A way to say that the symbols are wrong.
3. **Move, open, go back.** A small shelf of cards with one marked. Move to it, A opens it, B returns.
4. **Look inside.** X for the small buttons on a card, B out.
5. **Watch.** A short bundled video (ours, made by a script with ffmpeg, under 300 kB, plays in both browsers). A, left and right, View to fill the screen, View back.
6. **Tap for the page, hold for the browser.** Hold Y, let go when the ring is full.
7. **Ready.** "Menu, then Controls, shows every button." Start browsing.

Every step can be skipped, one at a time or all, by pad and by mouse. Progress is visible. Text is one short sentence per step. It must look like the work of people who care: calm, large type readable from a sofa, on the 7" screen of a Steam Deck (1280x800) and on a phone-width window, with motion that respects `prefers-reduced-motion`. Tokens are in `src/styles.css`, the logo in `public/favicon.svg`.

## When nothing happens

A help view with only what applies, chosen from browser, system and what the user says they have (Xbox, PlayStation, Switch, 8BitDo or other; cable or Bluetooth). It keeps listening, and goes on by itself when a button arrives. The rules are a pure, unit-tested module (`src/shared/environment.ts` or similar). Facts and sources: `.temp/research/gamepad-support.md`, sections 1 to 7. The ones that matter most:

| Firefox on a Mac | Cable | Bluetooth |
| --- | --- | --- |
| Xbox | never seen | should work, not confirmed on current macOS: "try" |
| DualSense | works | listed but gives no input: use the cable |
| DualShock 4 | works | unknown |
| Switch Pro, 8BitDo in Switch mode | broken | broken: only a Chromium browser helps |
| 8BitDo | macOS mode (A) by cable | unknown |

Also: Steam holding the controller, Steam Deck and handheld modes (ROG Ally, Legion Go), Flatpak and Snap permissions on Linux with the command to copy, third-party Xbox-style pads by cable in Chrome on a Mac, `dom.gamepad.enabled`, resist fingerprinting (LibreWolf: pads are hidden from web pages though this page sees them), a `mapping` that is not `"standard"`. Pairing steps by brand. Say "try" where the research says unverified. Firefox may gain support soon, so no "never".

Site access: if `permissions.contains({ origins: ["<all_urls>"] })` is false, say what it is for and offer the button. That one needs a mouse or touch, so say so.

## Popup and settings

- Popup: the controller, or "Press a button"; who has the controller on this site (Auto, Handheld, Page); Set up again; Settings.
- Settings: grouped (controller, buttons, screen, sites) with headings, `holdTime` included. The order of rows is tested in `e2e/crawl.spec.ts`; move things only for a reason and update the test to match.

## README

Correct the paragraph on Firefox and macOS, which is wrong for PlayStation and Switch controllers. Keep it short and point to the welcome page.

## Tests

Unit tests for the rules. End to end: the whole welcome page by pad alone; the help branch appears and goes away when a pad arrives; it opens on install but not on update. Tickets 01 and 02 are changing `src/agent/` and `src/host/` at the same time: do not edit those. If something there blocks you, put it in the report.
