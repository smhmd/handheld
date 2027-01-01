# One session for the controller, outside every page

Every page used to read the controller for itself. A site can forbid that, two pages can show at once, and a page dies in the middle of a hold and starts out knowing nothing. Each bug that came of it was answered with a flag or a clock that carried something from one page to the next.

Now there is one **session** (`src/session/`). It reads the controller, tells taps from holds, and knows whether the pad is in use and whether the cursor is on. Pages are told what was pressed, and decide what it means where the user is. The browser's own actions, which are the bumpers and the tab actions on a hold, are carried out without asking a page, so they work past one that is hung, still loading, or the browser's own.

- **Which page is in front** is asked of the browser (`src/background/front.ts`), never of a page. What came of an action is the next answer.
- **A page hears that a button went down, and acts only on a tap whose start it heard.** So a press that began on another page needs no special care.
- **With no browser window in front, the controller is not read at all.** On the way back, what is down already counts for nothing. Browsers do not always say that another program came to the front, so the first movement after a rest asks again. That one press can still get through if neither the window nor the page was told, as it could before.
- **If the session has to start over**, the page in front tells it what it was last told.
- **A page that has the controller for itself** hears only the switch.

## Where it lives

In Chromium, in an offscreen document. It counts as visible, belongs to no site, and is there between pages. It reads on a timer, because animation frames do not run there: every 4 ms while the controller is in use, every 16 once it has rested for five seconds, and every 50 without one. It shares a process with the service worker. Firefox has nothing like it. There the page in front reports what the controller looks like, and the session is in the background page, which may sleep when nothing is pressed.

## Without a click

Full screen, and a video with sound, need user activation. Chromium gives it for a press only to a visible, **focused** page that reads the controller, which the offscreen document is not. So while the pad is in use a page goes on calling `getGamepads()` for that alone (`askForActivation`). Where the site forbids it:

- The window takes the whole screen and the player the whole window (`src/agent/fill.ts`). Only for a player in the page itself: one in a frame cannot grow out of it.
- A video starts without its sound, and the bar asks for one click or touch.

## Compared

Both versions were built and ran the same tests. In the first, only the reading moved and pages were sent the raw state.

|                                   | before    | raw state to pages | session            |
| --------------------------------- | --------- | ------------------ | ------------------ |
| press to focus, middle / 90%      | 8.8 / 15  | 4.6 / 7.8 ms       | 5.0 / 7.7 ms       |
| LB on a page that is busy for 5 s | waits     | 4.9 s              | 16 ms              |
| LB with the worker asleep         | -         | 82 ms              | 81 ms              |
| Held B, cursor, wake across pages | passed on | passed on          | nothing to pass on |

Sending raw state also meant that a quick press could be over before a page looked, so it had to be queued.

Considered: removing the site's `Permissions-Policy` header. An extension can only remove all of it, and with it the site's limits on the camera and the rest.
