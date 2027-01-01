# Focus moves on a map of the page, and the map is checked

Where a press leads used to be a score, worked out from one box for every press. It did not know that a page has columns, shelves and sidebars, so each surprise was answered with another exception. It also read the whole page for every press, 20 ms on the middle page and 50 on slow ones.

Now the page is read once (`src/agent/survey.ts`) and turned into a map (`src/nav/`): rows and columns within each other, with the stops as leaves. A press takes the next place in the innermost row or column that has one. The page's own containers are the start of it, but groups whose boxes run into each other are taken apart, because what the eye sees wins over the markup. Boxes only decide which item of a row or column to enter, by the lane, and overrule the map when something plainly nearer lies straight ahead: a wrong map must not make a wrong move.

Things to know when changing it:

- `src/nav/` has no DOM. A layout that goes wrong on a page becomes a few boxes in `nav.test.ts`.
- What scrolls or stays put by itself is a region. Boxes are kept as they were surveyed and shifted by how far their region has moved, so scrolling does not make the map stale. Changes to the page do, and so does finding the focus or a chosen stop elsewhere than surveyed.
- A move along the layout must really lead further that way. The next part of a layout can begin before the last one ends, and holding down then went round in circles. `nav.fuzz.test.ts` holds this for random layouts.
- Turning back retraces the moves themselves, not the map.
- After a survey, while the browser is idle, the check follows every press from every stop on screen. A stop that cannot be reached or left gets a press redirected to it, a **repair**. Every repair is a flaw in the map, and `vpx e2e/bench/run.ts` counts them.
- A **panel** laid over the page, such as what an icon opened beside itself, is a region too (`src/agent/panels.ts`): placed out of the flow, with a background or shadow, on top wherever it is hit, and hiding something. Its own box counts. If it lies straight that way, nearer than any stop that does, a press goes into it, although nothing in it may be level with where focus is. What it hides is not there to go to. Measured for every column and for every bar that stays on screen as well: fewer trips arrive, so it holds for panels only.
- Up and down, what floats over a page comes after all of the page. Endless pages have no after, so View goes to it as well. A repair may break that only where the page has no more to scroll.

## What counts as one stop

Cards come from repetition. Three things that do not repeat are gathered afterwards (`src/agent/gather.ts`), from the finished stops, so nothing inside a card is ever touched:

- A row of three or more small buttons is a **group**. A press going past costs the same either way, so a missed group costs little while a wrong one hides choices behind an extra press. In doubt there is no group: it takes `role=toolbar` or `role=group`, or icons, because words alone are usually filters. The saved pages have many rows of navigation, tabs, tags and footer links, and none of them is a group.
- A text with one control that shows the rest of it is one stop, and A presses that control.
- A post whose time links to the page's own address is open already. It is taken apart instead: its video or picture, its words, its actions as a group.

## Judging a change

Judge a change by the benchmark, not by one page: `vpx e2e/bench/run.ts --ref <commit>` sends the same simulated person on the same trips with both versions.

Considered and measured: the distance `13d² + s²` that Android uses when nothing is in line (arrives as often, but takes more presses than `d + 2s`); placing a link that wraps by its longest line (fewer arrive, on Wikipedia).

## Videos that were passed over

Shadow roots were never the trouble, open or closed. These were, each seen on a copy of how Reddit builds its posts (`e2e/reddit-page.ts`): a slot taken for the player's box, which has no size, so the ring stayed where it was; every silent loop taken for decoration, though in a post it is what the post is about, and one with buttons is there to be watched; a frame that fills its post taken for the post itself; and a link laid over a whole post, which hid what is under it once it led to the page it was on. A link like that makes its box a card, and where it leads nowhere new it is no stop at all.

The ring around a row of actions fits its buttons. What holds them can be much wider.
