# One way to move, and taps for the page, holds for the browser

The stick once jumped between cards while the D-pad visited every control. In use that meant dead ends: a direction that did nothing on one input worked on the other. Now both do the same. A move goes to the best stop that way, a card or a loose control. Sideways with nothing in the row, it goes into the card, then anywhere that way. Up and down scroll before settling for something small. So a bump always means there is nothing there, and turning straight back always returns to where the last move began.

Two rules came later, from use. Rows of one list are never skipped: a control at the far end of the next row comes before one straight ahead two rows down. And sideways past the last control inside a card carries on to what is beside the card. `e2e/crawl.ts` walks a page and reports every dead end, and every one is a bug.

Later the stick got back what the D-pad cannot have: four more directions. Up, down, left and right are 50 degrees wide and the four between them 40. Between two, a press leads **to the next row, and there one over on that side**. If that row has nothing there, it goes one over first and then up or down, then to whatever is in that corner. It never lands against either of the two, and bumps only if the corner is empty and straight on would. The opposite corner retraces it.

It was first a matter of angle: where a line from the focus would end. That was exact and felt stubborn. From a wide video, a line down and to the left still ends below the middle, so nearly half of all diagonals led where straight down would have, with something on that side. Nobody aims along a line; they mean the next one over. With the layout deciding instead, that is one in eleven. Someone whose thumb is off by 20 degrees arrives more often than before (96.2% against 94.5%) in 9% fewer presses. The price is paid by someone who means only the four directions with that same thumb: one press in five now counts as a diagonal, and they arrive less often. At 12 degrees that hardly shows. The widths are `STRAIGHT_DEGREES` in `src/pad/reader.ts`, to be tuned by feel.

A push is read once the stick is nearly out, goes no further, or has taken 50 ms, since a thumb often curves on its way. With made-up pushes this reads the meant direction 0.3 to 2 points more often, and costs 13 ms on average.

A wrong guess at what is a card then costs one extra press (X, for its own buttons) and never hides anything.

Taps act on the page and holds on the browser. A button with a hold can only act on release, so A, the bumpers and the stick clicks have none: they are used most, in bursts, or pressed by accident. Holds fill a ring around the button on the bar and can be let go of. At 450 ms people closed tabs by accident, so a hold takes 0.8 seconds, and closing a tab 1.3. A setting makes both shorter (0.65 times) or longer (1.5 times).

The bumpers and the holds are the browser's from anywhere, a menu, the keyboard or a film included (see [ADR 0007](0007-contextual-button-grammar.md)). Menus and the keyboard had no holds once, so that B, X and Y were instant there. That made our own new tab an exception, and the browser's buttons something that could be missing. Now those wait for release there too, which is the length of a tap. What a hold does to the page is out of reach while something covers it. Holding B goes on from tab to tab.

Holds could not be discovered, so the Controls list in the quick menu shows them all, and does what is chosen there without holding. A press that only wakes the pad does nothing as a tap, but can still be held, since a hold shows what is coming.

Considered: moving through every control, faster when held (passes every small button on the way); a button that cycles through inputs (unpredictable, and slower as pages grow).
