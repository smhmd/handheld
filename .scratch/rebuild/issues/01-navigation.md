# 01 Navigation that knows how a page is laid out

Status: ready-for-agent

## Goal

Replace the per-press search with a **map** of the page: a tree of regions, rows, columns and items, built once and reused until the page changes. A press walks the tree. Geometry only chooses inside a group. The finished map is checked, so every stop can be reached.

Delete what it replaces. Do not keep the old scoring beside it, except as the one plain fallback described in "Moving".

## Shape

`src/nav/` holds the pure part: no DOM, plain data in and out, tested in Vitest without a browser.

- **Survey** (`src/agent/`, DOM): one read pass that turns the page into data. Stops as today's `collect` and `findCards` find them, each with its rect, whether it is pinned, and its chain of containers. Containers with what CSS and ARIA say about them (flex or grid direction, scrolls sideways or down, fixed or sticky, list, feed, toolbar, nav). Rects in document coordinates (or those of the scroller they are in), so scrolling does not make the map stale.
- **Map** (`src/nav/`): the tree.
  1. The topmost modal, popup or player controls is the whole world while open.
  2. Pinned things and scrollers are regions of their own.
  3. DOM containers that hold two or more groups of stops become groups. One whose box interleaves with its siblings' is dissolved into its parent: what the eye sees wins over the markup.
  4. Children are arranged by recursive cuts along whitespace. A grid, when most items share a top edge with one in another column: rows first. Otherwise columns first (sidebar and feed, masonry, two panes).
- **Moving**: first answer wins.
  1. Turning back retraces the way here, several steps deep, while those places are still that way.
  2. The next sibling that way, from the innermost group outwards. In something that scrolls sideways, items off screen count.
  3. Entering a group: the near edge along the direction, and across it whatever overlaps the **lane** most. The lane is where the user is travelling (today's `anchor`, as an interval): something wide that covers it leaves it alone. Coming back to a shelf, sidebar or column returns to where one was in it, if that is on screen.
  4. A group's answer is overruled when something plainly nearer lies straight ahead: a wrong tree must not make a wrong move.
  5. Fallback without a sibling: `13 * major^2 + minor^2` over all stops, `minor` being the gap to the lane's interval and not between centres.
  6. Then scrolling, then a bump, under the rules there are now (`JUMP_LIMIT`, reading through tall things, pinned things never above or below the page while it can still scroll).
- **Check**: with the map built, compute all four moves for the stops on screen and find the strongly connected parts. Whatever cannot be reached, or cannot be left, gets the best edge that now bumps. Repairs are counted, and the benchmark prints them: each is a flaw in the map.
- **Reuse**: rebuilt lazily before a press, only if something changed (mutations, resize, a layer opening) or focus nears the edge of what was surveyed. Our own hover attribute and ring are not changes. The target is still hit-tested when chosen. If that fails, rebuild once and choose again.

`landInMiddle`, `recover`, `firstTarget`, `nextRegion`, `lookInside` and `intoPage` should use the same map where that removes code.

Split `src/agent/agent.ts` (1800 lines) where the new seam makes it natural. Do not reorganise the player, text and cursor parts: ticket 02 edits those at the same time.

## Must hold

- ADR 0006's promises: rows are never skipped, turning straight back returns, a bump means nothing is there, both inputs move alike.
- `e2e/{navigation,cards,crawl,player,speed}.spec.ts` record decisions made from real use. If one looks wrong, say so in the report instead of weakening it.
- On `vpx e2e/bench/run.ts --thorough --ref ff5620d`, better or equal in every column of ALL and clearly better in arrived, presses, "comes back" and time. Aim: over 99% arrived, under 8 ms in the middle and under 16 ms at the 95th percentile, no page worse than before by more than noise.
- The simulated person is not sacred. Where a failed trip is their fault and not ours, correct them, and measure ff5620d again with the same harness.

## Also

- Unit tests for the map and moves on small hand-written layouts: grid under a banner and back to the same column, sidebar and feed both ways, carousel in a feed with memory, masonry, two-row stories, a wrong tree overruled, repairs. A fuzz test that random layouts are always fully reachable.
- ADR 0008 for the map. `CONTEXT.md` for the new terms (map, lane, region). README "Moving goes..." paragraph if behaviour changed.
