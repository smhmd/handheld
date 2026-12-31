# Contextual button grammar

Handheld maps a controller using Steam Input's distinction between **Action Layers** (overlays while page chrome is visible) and **Action Sets** (full-viewport modes like fullscreen video, keyboard, or launcher).

## Invariant anchors (never change meaning)

- **B** unwinds one depth: layer -> inside card -> modal -> history. Also on browser pages, where a tap used to close the tab. For 500 ms after leaving full screen it does nothing, so a double press does not leave the page too.
- **Menu** opens the quick menu and is never soft-locked by a layer.
- **All browser holds** stay invariant everywhere (see [ADR 0006](0006-one-way-to-move-taps-and-holds.md)).
- **Movement stays unified**: Left Stick and D-pad perform the same spatial navigation (half of handheld and TV users navigate UI exclusively with the D-pad).
- **LB / RB** stay browser tab switching whenever page chrome is visible; only full-viewport Action Sets (such as fullscreen video or keyboard caret) may repurpose them, keeping a "previous / next" verb. The same goes for **R3**: the cursor beside a page, mute in full screen.
- **No chords, double-taps, or holds on burst buttons** (`A`, `LB`, `RB`, `L3`, `R3`).

## Contextual slots (one verb family each, always shown on the bar)

- **A**: Primary verb for the focused target (`Open`, `Play`, `Type`, `Toggle`, `Choose`, `Adjust`). On a feed post with an embedded video, `A` opens the post; `X` looks inside and focuses the video first so `X` -> `A` plays inline.
- **X**: Secondary / inspect verb (`Look inside` on cards, `Captions`/`Skip` in player, `In new tab`/`Close tab` in launcher).
- **Y**: Find / query (`Search` on the page, `Type` in the browse-first launcher, Hold `Y` opens the launcher).
- **View**: Between the page and its video, from anywhere on it, in full screen. Going back restores focus and scroll. On a page without a video, macro-jump (headings inside a long article, landmarks across a page).

Every active contextual slot must appear in 1–3 words on the prompt bar, in the order A, B, X, Y, View, Menu. Buttons that do the same thing share a prompt. Per-site shortcut bindings are rejected in favor of general DOM and role heuristics.

## One description

`src/host/controls.ts` is a pure function from where the user is and the settings to what each button does and is called. The bar, the Controls list and the player and cursor layers all follow it, by action and not by button, so a remapped button keeps its meaning in a video. Before, each layer had its own list of prompts beside its own `switch` over buttons, and the two drifted apart: B was missing from the bar in video, and remapping did not apply there.

## Video is not a mode

There is nothing to enter or leave. The remote is what the pad does while a video is what you are looking at, and the video's time on the bar is the sign of it. The ring fades into the video and comes back out of it. The host counts the time itself from the last report, because reporting it would be a message every half second.

X is Skip while there is something to skip and captions otherwise, so for a second after Skip disappears it does nothing.

Considered: asking for A before a page's main video can be sought (one more press on every video page, for a slip the bar now shows); a press that only peeks in full screen (one more press to reach the site's buttons).
