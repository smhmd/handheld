# One way to move, and taps for the page, holds for the browser

The stick once jumped between cards while the D-pad visited every control. In use that meant dead ends: a direction that did nothing on one input worked on the other. Now both do the same. A move goes to the best stop that way, a card or a loose control. Sideways with nothing in the row, it goes into the card, then anywhere that way. Up and down scroll before settling for something small. So a bump always means there is nothing there, and turning straight back always returns to where the last move began.

Two rules came later, from use. Rows of one list are never skipped: a control at the far end of the next row comes before one straight ahead two rows down. And sideways past the last control inside a card carries on to what is beside the card. `e2e/crawl.ts` walks a page and reports every dead end, and every one is a bug.

Later the stick got back one thing the D-pad cannot have: it points. Both still move by the same four directions and the same rules, and within 20 degrees of straight they do the same. Beyond that the angle chooses among what lies in that direction: the item of the next row that way, or where the row has ended, what the stick points at. It never leaves a row that goes on, or passes something plainly nearer, and turning back retraces as ever. It was let in because it helps a clumsy thumb too. On the benchmark, someone off by 20 degrees arrives a little more often with it than without (93.2% against 92.0%), in 3% fewer presses, and someone who thinks in four directions is not thrown off their column.

A wrong guess at what is a card then costs one extra press (X, for its own buttons) and never hides anything.

Taps act on the page and holds on the browser. A button with a hold can only act on release, so A, the bumpers and the stick clicks have none: they are used most, in bursts, or pressed by accident. Holds fill a ring around the button on the bar and can be let go of. At 450 ms people closed tabs by accident, so a hold takes 0.8 seconds, and closing a tab 1.3. A setting makes both shorter (0.65 times) or longer (1.5 times).

The bumpers switch tabs from anywhere, a menu, the keyboard or a film included (see [ADR 0007](0007-contextual-button-grammar.md)).

Holds could not be discovered, so the Controls list in the quick menu shows them all, and does what is chosen there without holding. A press that only wakes the pad does nothing as a tap, but can still be held, since a hold shows what is coming.

Considered: moving through every control, faster when held (passes every small button on the way); a button that cycles through inputs (unpredictable, and slower as pages grow).
