# A press goes to the next row

Where a press leads was first a score for every box, which knew nothing of columns, shelves and sidebars. Then it was a map: a tree of rows and columns guessed from the page, overruled by boxes where it was plainly wrong, and repaired by a check that followed every press. Most bugs were in the guessing, and in keeping the three in agreement.

Now nothing is guessed ahead. **A press goes to the next row with something in the way, and takes what in it is nearest the line of travel** (`src/nav/move.ts`). In the way is

- what lies on that line,
- going up or down, what lies under the thing someone is on, if not under the line,
- going up or down, any row of the list they are in, even with its one button at the far end.

If nothing is, a press takes what lies that way at all, and straight on counts for much more than near.

What follows from that, rather than being looked after:

- Every move goes further that way, by its edges or, for two things lying over each other, by its middle. So holding a direction cannot go round in circles.
- There is nothing to repair. On 2,000 random pages of an ordinary kind everything can be reached and left again. On as many where things are strewn about or lie over each other, 22 of 75,000 stops could not. `nav.fuzz.test.ts` holds 400 of each at none. The cursor reaches anything.

Things to know when changing it:

- `src/nav/` has no DOM. A layout that goes wrong on a page becomes a few boxes in `nav.test.ts`, and the rule behind it goes into the random pages.
- The survey (`src/agent/survey.ts`) knows what there is and what holds it, and no positions. Boxes are read for every press, which takes a few tenths of a millisecond. So scrolling, and bars that move with it, make nothing stale. Changes to the page do.
- Going sideways into a column, or up and down into a shelf, leads to where one was in it, if that is in the same row. Turning back retraces the moves themselves.
- Up and down, what floats over a page comes after all of the page, until that has nearly nothing left to scroll. Endless pages have no after, so View goes to it as well.
- A **panel** is what an icon opened beside itself, or anything like it (`src/agent/panels.ts`): placed out of the flow, with a background or shadow, on top wherever it is hit, and hiding something. Its own box counts. If it lies straight that way, nearer than any stop that does, a press goes into it, although nothing in it may be level with where focus is. Someone in it stays in it until it ends that way, and after that comes what is past its edge. What it hides is not there to go to.

## How it came about

Two versions were built by two agents, the second without knowing of the first, and both ended at the next row. This one has the rule of the first, which is shorter and makes shorter trips, and from the second the boxes read at every press and what to do with things that lie over each other.

The verdict was given on trips that nothing had been chosen by, 4,416 for each:

|                          | arrive | presses | end well to the side |
| ------------------------ | ------ | ------- | -------------------- |
| the tree and its repairs | 97.2%  | 6.96    | 17.0%                |
| the second version       | 97.0%  | 6.99    | 16.6%                |
| this one                 | 97.3%  | 6.97    | 15.1%                |

So it gets people there as well as the tree did, and no better. It is here because it does so without guessing, repairs or circles, in a fifth less code. With a stick that is 12 degrees off, 97.6%, 96.6% and 96.8% arrive, on too few trips to tell them apart. On the trips they were built on, all new versions had looked better than that.

Also built and measured, each losing to what is here: the nearest box on the line and nothing else (shortest trips, but passes things in lists), the first version on its own (shorter trips, but 0.7% fewer arrive), no row passed in any container two things share (longer trips than the tree), and a table worked out ahead of where each press gets people soonest (fewer arrive, and nobody can tell why a press went where it did).

## What counts as one stop

Cards come from repetition. Three things that do not repeat are gathered afterwards (`src/agent/gather.ts`), from the finished stops, so nothing inside a card is ever touched:

- A row of three or more small buttons is a **group**. A press going past costs the same either way, so a missed group costs little while a wrong one hides choices behind an extra press. In doubt there is no group: it takes `role=toolbar` or `role=group`, or icons, because words alone are usually filters. The saved pages have many rows of navigation, tabs, tags and footer links, and none of them is a group.
- A text with one control that shows the rest of it is one stop, and A presses that control.
- A post whose time links to the page's own address is open already. It is taken apart instead: its video or picture, its words, its actions as a group.

## Judging a change

Judge a change by the benchmark, not by one page: `vpx e2e/bench/run.ts --ref <commit>` sends the same simulated person on the same trips with both versions. One round is off by half a point either way, so use `--thorough` for close calls, and `--seeds` for a verdict on other trips than it was chosen by.

Considered and measured: the distance `13d² + s²` that Android uses when nothing is in line (arrives as often, but takes more presses than `d + 2s`); placing a link that wraps by its longest line (fewer arrive, on Wikipedia).

## Videos that were passed over

Shadow roots were never the trouble, open or closed. These were, each seen on a copy of how Reddit builds its posts (`e2e/reddit-page.ts`): a slot taken for the player's box, which has no size, so the ring stayed where it was; every silent loop taken for decoration, though in a post it is what the post is about, and one with buttons is there to be watched; a frame that fills its post taken for the post itself; and a link laid over a whole post, which hid what is under it once it led to the page it was on. A link like that makes its box a card, and where it leads nowhere new it is no stop at all.

The ring around a row of actions fits its buttons. What holds them can be much wider.
