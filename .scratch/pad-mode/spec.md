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

| Input | Page | Player | Keyboard | Cursor |
| --- | --- | --- | --- | --- |
| D-pad / left stick | move focus | seek, down for site controls | move | stick moves, D-pad returns to focus |
| Right stick | scroll | volume | - | scroll |
| A | activate | play / pause | type | click, hold to drag |
| B | dismiss, then back | leave | close | leave |
| X | open in background tab / context menu | captions, or Skip when offered | backspace | context menu |
| Y | launcher | fullscreen | space | launcher |
| LB / RB | previous / next tab | seek 30 s | move caret | tabs |
| LT / RT | fast scroll | scrub | shift / symbols | fast scroll |
| L3 / R3 | site search / cursor | - | caps / - | - / leave |
| View / Menu | next page region / quick menu | - / quick menu | voice / enter | as page |

## Movement rules

1. Candidates in line with the anchor beat those off to the side. The anchor persists across vertical moves, so a column is kept.
2. Same link twice in one card is one target. A player is one target.
3. A target must be hittable: covered elements are skipped, which also handles overlays.
4. Vertical targets more than most of a screen away scroll the page instead, so text can be read.
5. Fixed bars are chosen only when the page itself has nothing further that way.
6. If focus has scrolled off, the next press re-anchors on screen. It never activates something unseen.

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

## Not yet tried

Needs a person with the hardware or an account: a physical controller (rumble, Steam Input, each brand's ids), real speech, xCloud and GeForce Now, Netflix seeking, Plex and Jellyfin. Reddit blocked the test browser.

## Not possible

Permission prompts, `alert()`, file pickers and Chrome's own UI cannot be operated by an extension. They need touch or the OS keyboard.
