# Focus moves by what is in the way, on a map of the page

Where a press leads used to be a score, worked out from one box for every press. It also read the whole page each time, 20 ms on the middle page and 50 on slow ones.

Then the page was turned into a tree of rows and columns. A press took the next place in the tree, boxes overruled it where it was plainly wrong, and a check redirected presses to whatever could not be reached. Three parts, each there because of the one before. Going round in circles came from the tree, and every rule for when it and the boxes disagreed was another thing to get wrong.

Now the page is still read once (`src/agent/survey.ts`), but the map (`src/nav/`) is only boxes, and what each of them is in. One rule decides: **the next row with something in the way, and in it what is nearest the line of travel.** In the way is

- what lies on that line,
- going up or down, what lies under the thing someone is on, if not under the line,
- going up or down, any row of the list they are in, even with its one button at the far end.

If nothing is, a press takes what lies that way at all, and straight on counts for much more than near.

Things to know when changing it:

- `src/nav/` has no DOM. A layout that goes wrong on a page becomes a few boxes in `nav.test.ts`, and the rule behind it holds for random pages in `nav.fuzz.test.ts`.
- Every move leads further that way, so there is no going round in circles.
- On any ordinary page everything can be reached and left again. That is a test, not code that redirects presses. Where things lie over each other it is not certain, 2.4% of stops on random layouts of that kind. The tree without its check was no better there, 2.5%. The cursor reaches those.
- What scrolls or stays put by itself is a region. Boxes are kept as they were surveyed and shifted by how far their region has moved, so scrolling does not make the map stale. Changes to the page do, and so does finding the focus or a chosen stop elsewhere than surveyed.
- Turning back retraces the moves themselves, not the map.
- What lies over the page is a **surface**, and someone on a panel stays on it until it ends that way. After that comes what is past its edge.
- A **panel** is what an icon opened beside itself, or anything like it (`src/agent/panels.ts`): placed out of the flow, with a background or shadow, on top wherever it is hit, and hiding something. Its own box counts. If it lies straight that way, nearer than any stop that does, a press goes into it, although nothing in it may be level with where focus is. What it hides is not there to go to.
- Up and down, what floats over a page comes after all of the page. Endless pages have no after, so View goes to it as well.

Given up with the tree: going back into a sidebar leads to what is level, not to where one was in it. Turning straight back still does.

## What counts as one stop

Cards come from repetition. Three things that do not repeat are gathered afterwards (`src/agent/gather.ts`), from the finished stops, so nothing inside a card is ever touched:

- A row of three or more small buttons is a **group**. A press going past costs the same either way, so a missed group costs little while a wrong one hides choices behind an extra press. In doubt there is no group: it takes `role=toolbar` or `role=group`, or icons, because words alone are usually filters. The saved pages have many rows of navigation, tabs, tags and footer links, and none of them is a group.
- A text with one control that shows the rest of it is one stop, and A presses that control.
- A post whose time links to the page's own address is open already. It is taken apart instead: its video or picture, its words, its actions as a group.

## Judging a change

Judge a change by the benchmark, not by one page: `vpx e2e/bench/run.ts --ref <commit>` sends the same simulated person on the same trips with both versions.

Considered and measured: the tree with its check, against what replaced it, on the same 23 pages and trips (97.3% and 97.4% arrive, 7.20 and 6.98 presses, 1.4% and 1.0% of moves pass something, 16.0% and 14.4% end well to the side); the nearest box on the line and nothing else (6.84 presses, but 2.1% pass something, above all in lists); no row passed in any container two things share (more presses than the tree); the same without the rule about lists (6.87 presses, but rows with one button at the far end are passed, which was reported from use); the distance `13d² + s²` that Android uses when nothing is in line (arrives as often, but takes more presses than `d + 2s`); placing a link that wraps by its longest line (fewer arrive, on Wikipedia).

## Videos that were passed over

Shadow roots were never the trouble, open or closed. These were, each seen on a copy of how Reddit builds its posts (`e2e/reddit-page.ts`): a slot taken for the player's box, which has no size, so the ring stayed where it was; every silent loop taken for decoration, though in a post it is what the post is about, and one with buttons is there to be watched; a frame that fills its post taken for the post itself; and a link laid over a whole post, which hid what is under it once it led to the page it was on. A link like that makes its box a card, and where it leads nowhere new it is no stop at all.

The ring around a row of actions fits its buttons. What holds them can be much wider.
