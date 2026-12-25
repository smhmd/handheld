# Pad Mode: spec and plan

Status: ready-for-human

Vocabulary is in `CONTEXT.md`, decisions in `docs/adr/`.

## Research findings

Checked against Chromium source and probes in Chromium 161.

- Pad data is gated on page visibility, not focus. A document sees no pad until a button press or an axis past 0.5.
- `getGamepads()` with a button past its threshold grants user activation if the page is visible and focused.
- Calling it while prerendering cancels the prerender. Listening for `gamepadconnected` does not, and costs nothing without a pad.
- A main-world override of `navigator.getGamepads` is invisible to the isolated world: detection and masking cannot affect us, and E2E tests can fake a pad in the isolated world with no test hooks in the product.
- Popovers opened after fullscreen or `showModal()` paint above both, but are inert under them.
- Speech recognition starts in an offscreen document once the extension has microphone permission.
- `runtime.getFrameId` does not exist in Chrome, so frames introduce themselves.

Prior art:

- Gamepad Navigator: tab-order movement on the bumpers, arrow keys on the D-pad. Works only as well as the page's keyboard support. We need spatial movement and pointer events.
- lrud-spatial (BBC): nearest edge point, containers. Good on authored TV layouts, no occlusion or scrolling.
- Android `FocusFinder`: candidates in line with the source beat nearer ones off to the side. The base for our scoring.
- Android TV player: centre plays or pauses, left/right seeks, up/down reveals controls.

## Controls

See the table in the README.

## Movement rules

1. Candidates in line with the anchor beat those off to the side. The anchor persists across vertical moves, so a column is kept.
2. Same link twice in one card is one target. A player is one target.
3. A target must be hittable: covered elements are skipped, which also handles overlays.
4. Vertical targets more than most of a screen away scroll the page instead, so text can be read.
5. Fixed bars are chosen only when the page itself has nothing further that way.
6. If focus has scrolled off, the next press re-anchors on screen. It never activates something unseen.

7. See ADR 0006 for how a move is chosen.
8. After free scrolling, focus goes to what is in the middle of the screen, preferring videos.
9. A play button covers its whole poster, since before playing there may be no video element.
10. An answer that arrives after something else has opened must not open anything itself.

## Order of work

1. Pad reader, settings, spatial scoring: pure, unit tested.
2. Agent, host, ring, prompt bar: E2E with a fake pad.
3. Yielding, frames, tabs, launcher, menu.
4. Keyboard, voice, player, cursor, feedback.
5. Settings page, start page, rescue. Then real sites.

## Learned from real sites

Tried on Wikipedia, Hacker News, YouTube, BBC, GitHub, MDN, Twitch and DuckDuckGo. Each rule below has a test.

- Start on the first link of typical size, not the first element: otherwise logos and vote arrows set the column.
- Focus a field together with its label, or a small checkbox at the end of a row gets skipped.
- Hover previews cover the card that opened them and vanish when left. Keep the card's other links as stand-ins.
- Headers that slide away with a transform are still pinned.
- Players may go fullscreen on an outer wrapper, with their controls faded out.

A playtester who saw only a screenshot and the rules guessed the presses for seven goals on six live sites and was right once. Every fixture was green at the time. Fixed since, each with a test:

- Small links in no card were out of reach: rows trailing a card now belong to it, and a paragraph with links is a stop that A goes into.
- The start depended on sizes at that moment. It is now the first item of the page's largest family of items.
- Below something wide, people expect the first item, not the one under its middle.
- `body` may carry the page's overflow while the window does the scrolling (x.com). Scrolling `body` then does nothing.

Worth repeating after changes to movement. Load at most two sites at once: more, and pages arrive half finished and mislead.

## Not yet tried

Needs a person with the hardware or an account: a physical controller (rumble, Steam Input, each brand's ids), real speech, xCloud and GeForce Now, Netflix seeking, Plex and Jellyfin. Reddit, x.com and chess.com refuse the test browser, so their fixes rest on fixtures built from reports.

## Not possible

Permission prompts, `alert()`, file pickers and Chrome's own UI cannot be operated by an extension. They need touch or the OS keyboard.
