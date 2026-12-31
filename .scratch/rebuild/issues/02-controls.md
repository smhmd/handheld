# 02 Buttons that mean one thing, and video without modes

Status: ready-for-human

## Goal

Someone who has learned a button on a page already knows it in a video. What a button does is always on screen, and no hold is a secret.

## Video and page as one

- **View goes between the page and its video.** On a page about a video (the player `readPlayer` calls "main" or "asked", for as long as it is on the page), View from anywhere goes to that video full screen. View or B from there returns to the page, with focus where it was before. On other pages View is still the next part of the page. The bar always says which.
- In video the bar has: play state and time (`2:31 / 10:05`), A Pause, B (what it will do: "Exit full screen", "Back" or "Page"), X Captions or the skip label, View. The time is the visible sign that the pad is on the video. Playback time must not make `reportPlayer` send an event every half second.
- The ring fades out into the video and back in from it instead of vanishing.
- Holding left or right crosses any video in about 15 seconds: the first press is 10 s, repeats scale with its length (2 to 30 s each). The time shown follows at once.
- After leaving full screen, B does nothing for 500 ms, so that a double press does not leave the page.
- When Skip disappears, X does nothing for 1 s, so that it does not turn captions on.
- Beside a video on a page, the right stick's press is the cursor as everywhere. It mutes in full screen only.

## Consistency

- `PlayerLayer` acts on **actions**, not buttons, so a remapped button keeps its meaning in video.
- The bar keeps one order: A, B, X, Y, View, Menu. A prompt appears whenever its button does something that is not obvious, B included ("Step out", "Close").
- When dormant, the first press of A, B, X, Y, View or a direction only shows where focus is. Today B goes back blind. Bumpers and Menu act.
- On browser pages (`src/offscreen/`) B goes back (`chrome.tabs.goBack`) and holding it closes the tab, like everywhere. Today a tap closes the tab.
- `settings.holdTime` (`short`, `normal`, `long`; already in `src/shared/settings.ts`) scales both hold durations: 0.65, 1, 1.5. Its row in settings belongs to ticket 03.

## Finding out

- **Controls**, a new entry in the quick menu: every button with what tapping and holding it do right now, drawn with the pad's own symbols, for where the user is (page, inside an item, video, full screen). Choosing a line does it, so everything held can also be done without holding. It is built from the same data as the bar and `ACTIONS`, never from a second list.
- Quick menu with a video on the page: Speed (left and right change it) and Picture in picture where the browser has it. Nothing else that has a button.

## Must hold

- ADR 0006 and 0007 stay true, amended where this changes them. README's controls table and "In a video" paragraph follow.
- Works in Firefox too: no Chrome-only API without a check.
- Ticket 01 rewrites how `src/agent/agent.ts` moves at the same time. In that file, touch only the player parts, `back`, `readPlayer` and `reportPlayer`, and put new code in `src/agent/player.ts` where possible.
- Leave `src/options/`, `src/popup/` and `src/background/index.ts` alone except where a line is unavoidable: ticket 03 has them.

## Tests

One end-to-end test for each behaviour above that could break unnoticed, in `e2e/player.spec.ts` or `e2e/features.spec.ts`. Extend a test that already goes there rather than adding one beside it.
