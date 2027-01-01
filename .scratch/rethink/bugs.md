# The last stretch of bugs

Status: ready-for-agent

What went wrong from commit `9b7661d` on, and a little before it: what somebody saw, what caused it, and what was changed. No opinions on what should have been done. "Open" means not fixed. "Suspected" means the cause was made to happen in a test, but never caught in the act.

## Reading the controller

1. **Open. Nothing works on Instagram.** No press arrives. The site's permissions policy forbids `gamepad`, so `navigator.getGamepads()` throws in the content script and `gamepadconnected` never fires. The same on Threads, Messenger, WhatsApp and WhatsApp Web: 5 of about 40 large sites tried. With a fake controller, which bypasses the policy, navigation on Instagram is fine.
2. **LB went round 3 tabs of many, then 2.** Suspected: one press acted on by two pages, so each press moved two tabs. Every visible page polls the controller itself. Two are visible in Chrome's split view, a window that lost focus could go on for one more press, and the offscreen document that reads the controller on `chrome://` pages could still be there on an ordinary page. Changed: only the active tab may ask for a switch, two switches within 120 ms count as one, the offscreen reader acts only if the tab in front is restricted, focus is asked about again on blur. `f41cad0`, `src/background/tabs.ts`, `src/background/index.ts`, `src/host/host.ts`.
3. **The very first press of a controller also clicked something.** It is meant only to show where focus is. Browsers reveal a controller once something is pressed, and that press was then read as a new one. `2efdc97`. It came back on slow pages, because "left over from before" was decided by a 250 ms clock, and the first reading could come later than that. `21c738d`, `src/pad/reader.ts`.
4. **Holding B closed one tab, and the next one did not notice it was still held.** Each page starts reading from nothing and has to ignore what is down. Changed: the worker notes the time of the close, the next page asks for it, and its reader and press tracker pick the hold up again. `f41cad0`, `goOnClosing` in `src/host/host.ts`.
5. **Cursor mode was on in one tab and off in the next.** It lived in a page. Changed: a flag in session storage that every page asks for when it shows. `f41cad0`.
6. **Diagonals were read wrong.** A push of the stick counted as soon as it passed 55%, while the thumb was still on its way. Changed: it waits until 90%, or until it stops going out, or 50 ms. `1cb9287`.

## Modes, layers and who gets a press

7. **Holding B did nothing on our own new tab.** That page is an overlay, and overlays have no holds, so that they stay quick. Changed: the overlay has them when it is the page. `f41cad0`, `src/host/overlay-layers.ts`.
8. **LB and RB meant different things in different places**: tabs, 30 seconds in full screen, the caret in the keyboard, nothing in menus. The owner: "Browser buttons should always be browser buttons and not change behavior." Changed: the host takes them before any layer. `fcd65ed`.
9. **A diagonal from a playing video** was lost on the way through the video's layer, and could skip ten seconds instead. `1d929d3`, `src/host/player-layer.ts`.
10. **Remapped buttons did not work in a video, and B was missing from the bar there**: each layer had its own list of buttons and its own prompts. Changed: one description of every button in every place. `983f031`, `src/host/controls.ts`.
11. **A double press of B after full screen also left the page**, and **X turned captions on when Skip had just gone**. Changed: 500 ms and 1 s in which the button does nothing. `983f031`.

## Knowing the page

12. **The bar showed "Peek" a third of a second late.** Whether there was anything to peek at was looked up only after resting, because it used to be costly. `4df1697`.
13. **Videos were passed over.** A box of no size taken for the player's, so the ring did not move; silent loops taken for decoration; a frame that fills its post taken for the post; a link laid over a whole post hiding what is under it. `4df1697`, `src/agent/player.ts`, `src/agent/cards.ts`.
14. **A large picture in a link stayed half off screen.** The ring was drawn around the picture, and the page scrolled for the link, which has no height. `40ce410`.
15. **Holding down went round in circles.** The next part of a layout can begin before the last one ends. `40ce410`, `src/nav/move.ts`.
16. **Straight down from a video went to the leftmost button.** The line of travel was a single point, and that was read as the left edge. `1d929d3`.
17. **Left from an icon jumped over the popup it had just opened**, to the page behind it. Nothing in the popup was level with the icon. Later: something sticking out from under the popup still came first. `355d3ca`, `fbbc04e`, `src/agent/panels.ts`.
18. **Stories were not taken for items** because each wrapper had a class with a number in it, so no two looked alike. `0b420b4`.
19. **Rows of buttons were walked one by one; once grouped, the ring went around the much wider box that holds them.** `f0b5ef2`, `4df1697`, `src/agent/gather.ts`.
20. **An opened post started on its author, with its video hard to get to.** `f0b5ef2`.
21. **A bar floating over an endless page could not be reached.** Going down, it comes after the page, and the page has no end. `45adb83`.
22. **Hiding the mouse pointer would have hidden buttons from us as well.** Some can only be told by their `cursor: pointer`, which hiding replaces. Changed: what had it is remembered from before. `316d514`, `src/agent/mouse.ts`.

## Words

23. **"Look inside" was read as "open in a new tab"**, "More options" named what are not options, and "Turn Handheld off here" left people asking where. Now Peek, and Disable Handheld. `fcd65ed`, `dac3e69`, ADR 0009.

## Finding out

24. **The log recorded nothing on pages that were already open.** They were told through session storage, whose changes content scripts do not hear of. `f41cad0`.
25. **End-to-end tests failed in waves**, a different set each time. A fake tap could last long enough to repeat; the next test began before the last page had said its last; and, suspected, the owner's real controller was heard by the browsers under test. Changed: taps last one frame, the reset waits for quiet, real controllers are kept out. `dac3e69`, `a44d6f7`.
26. **The benchmark had never seen a button.** Chrome turns off every form control on a saved page. `c98b3f5`.
27. **Tests were built from the owner's examples** and passed, while random layouts for the same rule turned up another bug in the same code within a second. `fbbc04e`.

## What browsers do, whatever we build

- A page sees a controller only while it is visible, and only after a press or a push of a stick. Reading a press gives the page user activation, which full screen and playing with sound need.
- Chrome has offscreen documents, which count as visible. Firefox has none, and its background pages get no controller input.
- A page's permissions policy binds content scripts too, and a frame cannot be given what its parent does not have.
- Extensions cannot run on `chrome://` and `about:` pages or in the stores.
- Events from scripts are not trusted: they cannot cause `:hover`, or operate the browser's own popups.
