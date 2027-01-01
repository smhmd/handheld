# Yield to pages that use the pad like a game

A main-world script watches the page's own use of the pad. Polling alone proves nothing: many ordinary sites do it, and an earlier version wrongly gave them the pad (chess.com was reported). A page counts as a game when it polls steadily, reads the buttons or axes, and has a surface games draw on: a canvas over half the screen, a fullscreen canvas, or pointer lock. Cloud gaming hosts are listed, because their menus use the pad without one.

Getting it wrong costs little either way: holding View + Menu switches, and is remembered per site. When the user takes over a page that polls, the pad is masked from it so one press never does two things.

Chromium gates pad data on visibility, not focus, so Handheld reads nothing while none of the browser's windows is in front.
