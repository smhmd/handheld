# If we started over

Status: ready-for-human

## Checked again, by someone else

Both experiments and the benchmark were run a second time, and the numbers came out the same. Two things to know before building:

- **A real press in the offscreen document will most likely not count as a click on the page.** The experiment gave it that through the debugger. Chromium grants it only to a page that is visible and **focused** (`GamepadUserActivationFocus`, marked stable, in `navigator_gamepad.cc`), and the experiment itself prints that the offscreen document is not. So pages that allow it should go on calling `getGamepads()`, for the click alone and not for what it says. Where the site forbids it, moving, opening and scrolling will work, but full screen will not, and turning sound on may not, until the mouse, the screen or the keyboard was used once.
- **Boxes pass over more on pages that are lists**, which the total hides: 0 to 5.1% on Wikipedia's front page, 0 to 6.9% on Mastodon, 6.5 to 11.6% on itch.io. Twitch went the other way, 18.9 to 4.8%. ADR 0006 has "rows are never skipped" from real use.

The experiments themselves are not in the repo. The patch is `geometry.patch`, beside this file.

## In short

Most of these bugs come from four choices made early on, and would not exist without them.

1. **Every page reads the controller for itself.** Read it in one place that outlives pages, and keep everything remembered about it there. Ends Instagram, double tab switches, the held B, cursor mode per tab, leftover presses, and a second small program for `chrome://` pages.
2. **Whatever is open gets a button first, and the browser gets what is left.** Turn that round: the browser's buttons come first, everywhere, holds included.
3. **A video takes over the arrows while it is still on a page.** Arrows should move, always. Only full screen is a remote.
4. **A tree of rows and columns is guessed from the page, then corrected by boxes, then repaired.** Boxes alone do as well, and cannot go round in circles.

I would do the first now. It is the only fix I found for Instagram that leaves the site's own protection alone, and the browser does allow it. The fourth is nearly free to try: a patch is here. The third changes how Handheld feels, so it is the owner's call.

A smaller group, about recognising what is on a page, has no root to pull out. See "What stays hard".

## 1. One reader, one memory

### The problem

A page is the worst place to keep the controller. It can forbid it, two can be visible at once, it dies in the middle of a hold, and it starts out knowing nothing. Each bug was answered with a message, a stored flag or a clock that passes a little knowledge from page to page: `isClosing`, `closedAt`, `closingUntil`, `goOnClosing`, `hasCursor`, `matchCursor`, `SAME_PRESS_MS`, `FROM_FRONT`, `CARRY_OVER_MS`, `window-focused`, `RESUME_MS`.

### Instead

On Chrome, the offscreen document we already use for `chrome://` pages reads the controller all the time. It holds the presses, holds, cursor mode, what is open, and whether Handheld is awake. It asks the worker which tab is in front and talks only to that one. A page is left with two jobs: carry out commands (the agent, as now) and draw.

- "The tab in front" is looked up when acting, and never claimed by a page.
- A hold that closes a tab starts again while the button is down. That is one line, and no page is told about it.
- `chrome://` pages are ordinary places with nothing to draw on. `src/offscreen/rescue.ts` goes, and remapped buttons work there too.
- The log is written where decisions are made, so pages need not hear that it started.
- Tests have one controller to fake, in our own page. A real one cannot get in, and nothing waits for a new page to notice a pad.

Firefox has no such document. There the page in front sends the raw state of the pad to the background page, which accepts it only from the tab in front. Everything after the reading is the same code. Firefox is listed as not supporting the header Instagram uses, so that bug is probably Chrome's only.

### Checked

With small extensions in the same Chromium the tests use (`probes/`), on pages that forbid the gamepad:

| Question | Result |
| --- | --- |
| Can the offscreen document call `getGamepads()` while the page's own script gets a `SecurityError`? | Yes |
| Does a press there count as one on the page, which full screen needs? | Yes. A message sent under user activation carries it along, straight or through the worker, and the page went full screen. The same message without it carried none |
| How long is a message there and back? | 0.2 ms, 0.9 at worst, on an idle machine |
| How often can it read? | Every 4 ms. Animation frames never run there, so it has to be a timer |
| What does it cost? | No measurable memory, since it shares the worker's process, and under 1% of one core at 4 ms |
| LB nine times, 90 ms apart, over nine tabs | Nine single steps, in order, through a `chrome://` page and one that never finishes loading |
| B held for 6.5 s | Four tabs closed, 1.3 s apart, through the same two pages |

The last two use today's `PadReader` and `PressTracker` unchanged, and none of the code listed under "The problem".

### Not checked, and needs a real controller first

- **That a real button press activates the offscreen document.** I gave it the activation through the debugger. By secondary sources, Chromium grants it to whichever visible page calls `getGamepads()`. If it does not, Instagram still gets everything but full screen and sound, and other pages can go on calling `getGamepads()` for the activation alone.
- **That it stops when Chrome is not in front.** It would hear the pad during a game in another window. It has to close, or ignore everything, when no browser window has focus. Whether Chrome reports that correctly in Steam's game mode is the biggest risk here.
- Battery, and Firefox altogether.

### Considered

Removing the site's `Permissions-Policy` header. Short, but extensions can only remove the whole header, which also lifts the site's limits on camera, microphone and the rest.

## 2. The browser's buttons come first

The bumpers were taken out of the layers after they had meant four things. Holds are the same kind of button and were left in, so each layer says whether it has them (`holds`), and our own new tab had to be made an exception.

Starting over, a press goes through three fixed steps:

1. **Browser**: LB, RB, every hold, View + Menu. Nothing can take these or switch them off.
2. **Typing**: the keyboard, while it is open.
3. **Place**: `controls.ts`, for menus and the launcher too. No layer has a `press` of its own.

B, X, Y, View and Menu then act on release in menus as well. That costs the length of a tap, about a tenth of a second. A and the directions have no hold and stay instant.

Believed, not built.

## 3. Video: one remote, in full screen

ADR 0007 says "video is not a mode". But the arrows, A, B, X and View all change when focus reaches one, and it can begin by itself. That is a mode, and bugs 9, 10, 11 and 16 are its edges. So is much of `PlayerLayer`: `isPage`, `fromPage`, `remotePage`, leaving it by scrolling, by going down, or by turning on the cursor.

Instead:

- **On a page, a video is a stop like any other.** A plays and pauses. Directions move. View fills the screen. X peeks at the player's buttons.
- **In full screen, it is a remote**, as now. There is no page to move on, so nothing competes.
- **Skip gets a button of its own there.** Y has nothing to search in full screen. X is then always captions, and the one-second wait goes.

The price is skipping 10 seconds with left and right without going full screen. The owner kept that on purpose. Keeping it is fine, but then the edges come with it. A middle way is that only the video's own time bar, reached with X, seeks.

The half-second pause after full screen stays. A double press really is two presses, and no design removes that.

Believed. This is about feel, and needs a week of use rather than a test.

## 4. Boxes, and no tree

### The problem

`src/nav/` builds a tree, looks for the next place in it, overrules the tree when boxes disagree, then repairs what cannot be reached. Two sources of truth need rules for when they differ. Going round in circles (15) came from the tree: its next part can begin before the last one ends.

### Instead

One rule: **the nearest stop straight ahead in the lane, else the nearest that way at all.** Every step must lie further that way, so a circle is impossible and needs no test.

And one idea the page does need: **surfaces**. The page, a panel, a dialog and a floating bar each lie on top of something. You stay on the one you are on until it ends that way, and one that lies nearer comes first. That covers the popup (17), and dialogs could use it too.

### Checked

`geometry.patch` changes only `next()`. It ignores the tree, the siblings and the repairs. Benchmark with `--thorough`, 23 saved pages, same seeds:

| | arrived | presses | surprises | backwards | passed over |
| --- | --- | --- | --- | --- | --- |
| D-pad, now | 97.3% | 7.20 | 16.0% | 0.2% | **1.4%** |
| D-pad, boxes | 97.7% | **6.83** | **11.8%** | **0.0%** | 2.1% |
| Stick off by 12°, now | 96.9% | 7.77 | 11.4% | 1.4% | **1.1%** |
| Stick off by 12°, boxes | 97.3% | **7.43** | **9.6%** | 1.3% | 1.5% |

- Arriving is a tie. Of 1043 D-pad trips that were the same in both, 3 arrived only with the tree and 2 only without.
- Where both arrived, boxes were shorter 213 times and longer 71.
- All 83 end-to-end tests I ran pass (navigation, cards, groups, player, fuzz, crawl). Without surfaces, three about the popup failed.
- Seven of 36 unit tests fail. Five are choices: returning to where you were in a shelf or sidebar (2), and not passing a short row (3). Two are about repairs, and one of those is real: **in random nested layouts, not everything can be reached.** I saw no dead ends on the saved pages.
- Putting repairs back changed nothing measurable. Adding shelf memory or "never pass a row" each made the numbers slightly worse. Shelf memory may still feel right, which this benchmark cannot tell.

So the tree buys fewer items passed over, and a guarantee on paper. I would drop it, and keep the check as a **test** that reports what cannot be reached, rather than as code that redirects presses. That removes most of `check.ts` and the arranging half of `map.ts`, and much of `move.ts`. The survey, regions and panels stay.

Diagonals still walk along rows by calling `next()`. They work as they are, and I did not try to simplify them.

The simulated person presses towards what they see, which suits boxes. The pages are saved, so nothing loads or moves.

## Smaller roots

- **A stop should have one box.** Today nine functions answer where something is: `boxOf`, `rectOf`, `zoneOf`, `pictureOf`, `cardRect`, `outlineOf`, `focusRect`, `controlRect`, `ringElement`. The ring followed one and the page scrolled for another (14), and the ring was wider than its buttons (19). The survey should settle it once, as the box a person would draw, and the ring, scrolling, moving and the cursor should all take that.
- **A stop should be fully described when surveyed.** Peek appeared late (12) because the bar asks twice, once in passing and once at rest. Whether there is something inside belongs to the stop.
- **Recognising should only group, never hide.** Videos were passed over (13) because one that looked like decoration was no stop at all. If a guess only decides what belongs together, a wrong one costs a press.
- **Random pages before examples** (27). A new rule starts with what must hold on any layout. An example the owner sends is then one more page in the benchmark, not a rule.
- **A test bench proves it works before it is believed.** The benchmark now refuses to run if buttons are off (26). That belongs in every harness from day one.

## Every bug

| | Goes away with |
| --- | --- |
| 1 Instagram, 2 LB cycling, 4 held B, 5 cursor per tab, 24 log | One reader |
| 3 First press also clicked | One reader, mostly: waking happens once, in one place, rather than on every page |
| 25 Failing tests | One reader, for the real controller and late pages. A too-long fake tap was the test's own |
| 7 B on our new tab, 8 bumpers | Browser first |
| 9 Diagonal from a video, 16 down from a video | Arrows always move |
| 10 Remapping in video, 11 double presses | Already fixed at the root by `controls.ts`; Y for Skip removes one of the two waits |
| 15 Circles | Boxes |
| 17 Popup | Surfaces |
| 12, 14, 19 | One box and one description per stop |
| 13 Videos | Partly: group, never hide |
| 26, 27 | How we test |
| 6, 18, 20, 21, 22, 23 | Nothing here. See below |

## What stays hard

- **Saying what a page means** (18, 20, much of 13 and 19). Pages do not mark what is an item, a row of actions or the post they are about. There will always be rules of thumb, and they will be wrong somewhere. Cheap mistakes are the best we can do.
- **Reading a thumb** (6). Waiting until the stick settles is a real answer, not a patch.
- **A bar over an endless page** (21). View is a fair way out.
- **Hiding the pointer** (22). It changes the style we read. Remembering is a small local cost.
- **Words** (23). No design finds these. Show each new word to one person who has never seen Handheld, before it ships.

## In what order

1. An hour with a real controller: does a press in the offscreen document start full screen on Instagram, and does it fall silent when a game is in front? If not, stop and think again.
2. Move only the reading. The host stays in the page and is sent what the pad does. This alone should fix Instagram.
3. Move presses, holds, cursor mode and being awake. Delete the passing-on, and `rescue.ts`. Put the browser's buttons first at the same time.
4. Separately, try the geometry patch by hand for a few days.
5. Try video without taking over the arrows, and let the owner decide.

## Trying it again

`probes/activation/run.ts` and `probes/one-reader/run.ts` run with `vpx` from the repo root. `git apply .scratch/rethink/geometry.patch`, then `vpx e2e/bench/run.ts --thorough --person dpad,aim12`. The patch leaves dead code behind, so `vp run build` will not typecheck. I built with `vp build --mode development`.

Read for the browser facts: [user activation in Chromium](https://lists.w3.org/Archives/Public/public-webapps-github/2026Jul/0272.html), [what a blocked page gets](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/gamepad), [Firefox and the header](https://caniuse.com/mdn-http_headers_permissions-policy_gamepad). The first and last only as search summaries.
