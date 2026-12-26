# Contextual button grammar

Handheld maps a controller using Steam Input's distinction between **Action Layers** (overlays while page chrome is visible) and **Action Sets** (full-viewport modes like fullscreen video, keyboard, or launcher).

## Invariant anchors (never change meaning)

- **B** unwinds one depth: layer -> inside card -> modal -> history.
- **Menu** opens the quick menu and is never soft-locked by a layer.
- **All browser holds** stay invariant everywhere (see [ADR 0006](0006-one-way-to-move-taps-and-holds.md)).
- **Movement stays unified**: Left Stick and D-pad perform the same spatial navigation (half of handheld and TV users navigate UI exclusively with the D-pad).
- **LB / RB** stay browser tab switching whenever page chrome is visible; only full-viewport Action Sets (such as fullscreen video or keyboard caret) may repurpose them, keeping a "previous / next" verb.
- **No chords, double-taps, or holds on burst buttons** (`A`, `LB`, `RB`, `L3`, `R3`).

## Contextual slots (one verb family each, always shown on the bar)

- **A**: Primary verb for the focused target (`Open`, `Play`, `Type`, `Toggle`, `Choose`, `Adjust`). On a feed post with an embedded video, `A` opens the post; `X` looks inside and focuses the video first so `X` -> `A` plays inline.
- **X**: Secondary / inspect verb (`Look inside` on cards, `Captions`/`Skip` in player, `In new tab`/`Close tab` in launcher).
- **Y**: Find / query (`Search` on the page, `Type` in the browse-first launcher, Hold `Y` opens the launcher).
- **View**: Macro-jump (headings inside a long article, landmarks across a page, `Fullscreen` in player).

Every active contextual slot must appear in 1–2 words on the prompt bar. Per-site shortcut bindings are rejected in favor of general DOM and role heuristics.
