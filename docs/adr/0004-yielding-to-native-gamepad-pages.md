# Yield to pages that keep polling the pad

A main-world script counts the page's own `getGamepads()` calls. One or two calls is fingerprinting; sustained polling is a game, so Pad Mode goes to passthrough. Cloud gaming hosts start there. Holding View + Menu switches either way and is remembered per site. When the user takes over a page that polls, the pad is masked from it so one press never does two things.

Chromium gates pad data on visibility, not focus, so Pad Mode also checks that the window is focused.
