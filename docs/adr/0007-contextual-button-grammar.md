# A button has one job

**A button does one thing. Where that makes no sense, it is not shown and does nothing. It never borrows another job.**

The owner asked for this three times before it was a rule and not a list of cases: first for the bumpers, which had meant four things, then for the whole browser ("it has to always be hold Y"). In between, buttons were filled wherever they would otherwise have been idle: Y opened the tabs where a page had no search, A peeked where there was nothing to open, X clicked right where there was nothing to peek at, View changed with whether a page had a video. Each was handy on its own. Together they meant that nobody could know a button without reading the bar.

| Button | Tap                                                                          | Hold               |
| ------ | ---------------------------------------------------------------------------- | ------------------ |
| A      | does it: opens, selects, types, plays. Never goes into anything              |                    |
| B      | one step back: out of what is open, out of an item or a video, then the page | Close tab          |
| X      | Peek: to the small controls of an item, a row, a text, a frame or a video    | Open in new tab    |
| Y      | Search: the page's own search field                                          | Tabs and bookmarks |
| LB, RB | Previous tab, Next tab                                                       |                    |
| View   | Next section, and on a video Full screen                                     | New tab            |
| Menu   | Menu                                                                         | Reopen closed tab  |
| L3     | Back to top                                                                  |                    |
| R3     | Cursor                                                                       |                    |

- A tap acts on the page and a hold on the browser, everywhere and over everything ([ADR 0006](0006-one-way-to-move-taps-and-holds.md)). What can be held for is never to be had by a tap as well.
- View is the one button with two, by what has the focus and not by what the page has. From elsewhere on the page its video is in the quick menu.
- What has no button of its own goes in the quick menu, not on a button that happens to be free: captions, mute, speed.
- No chords, double taps, or holds on buttons used in bursts (A, LB, RB, L3, R3). For 500 ms after leaving full screen B does nothing, so a double press does not leave the page too.

Three places are not a page, and have keys of their own: the on-screen keyboard (X deletes, Y is space, as on consoles), the cursor, which is a mouse (A clicks, X clicks right), and a slider being moved. Holds work the same over all of them.

In the list of tabs and bookmarks Y is Search too, and holding X opens in a new tab as it does on a page. Closing another tab from there is gone: it was a tap of X, and closing is holding B, which closes the tab one is in. On the browser's own pages, where nothing can be shown, Menu and holding Y open the start page, which has both.

`controls.test.ts` goes through every place and situation and holds each button to its job.

## One description

`src/host/controls.ts` is a pure function from where the user is and the settings to what each button does and is called. The bar, the Controls list and the player and cursor layers all follow it, by action and not by button, so a remapped button keeps its meaning in a video. Before, each layer had its own list of prompts beside its own `switch` over buttons, and the two drifted apart: B was missing from the bar in video, and remapping did not apply there.

## Video

The remote is what the pad does while a video has the focus: left and right skip ten seconds, and up or down lead back to the page. In full screen there is no page, so up and down go to the player's buttons as X does, the triggers rewind and fast forward, and the right stick is the volume. The ring fades into the video and comes back out of it.

The bar had the video's time before its prompts, as the sign of being in one. It went because the site shows its own, and a clock next to the buttons says nothing about them. A better sign is still to be found.

"Skip intro" and "Skip ad" are among the player's buttons, like any other. They were X alone once, which then had to mean captions the rest of the time, and nothing for a second in between.

Left and right press the site's own arrow keys, as often as it takes to get ten seconds on, so the site shows it in its own way ("+10" on YouTube). Where that moves nothing, the time is set instead, and the key is not tried again on that video. Nothing here knows a site by name, but for Netflix, where setting the time breaks the video. The triggers go to the second, so they always set it.

No press waits for a video to start. It may never: `play()` stays open for as long as there is nothing to play. Nor does the next press wait longer than three seconds for any answer, such as from a frame that hangs.
