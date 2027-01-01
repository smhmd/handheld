# Handheld

Browsing any web page with a controller, the way a console or TV interface works.

## Language

These are words for us. Card, stop, inside, launcher, remote, passthrough, layer, place and deadzone never appear on screen. What does is in [ADR 0009](docs/adr/0009-words.md).

**Pad**: the one active controller. _Avoid_: joystick, device.

**Session**: the one place that reads the pad and remembers how it is used, for as long as the browser runs. Tells taps from holds and does what belongs to the browser itself.

**Front**: the page the pad is for, as the browser says. Nothing while another program is in front.

**Host**: the part that runs in a tab's top frame. It hears from the session what was pressed, owns the layers and draws the HUD. It never reads the pad. _Avoid_: reader.

**Agent**: the part that runs in every frame. It carries out commands on that frame's document and never reads the pad. _Avoid_: frame script.

**Layer**: one meaning of the buttons (page, cursor, player, keyboard, launcher, menu). The topmost layer gets input first, after the browser.

**Target**: something on a page that focus can land on. One card or player is one target, even when built from several links.

**Card**: a repeated item on a page, such as a video in a grid or a post in a feed, found by its siblings looking alike, or by the page marking it as an article. Its main target is what A does on it.

**Stop**: where a move can land: a card, a group, a text, or a target that is in none of them.

**Group**: a row of small buttons that act on something else, such as like, share and save under a video. One stop that A goes into. Rows people choose from directly are not groups: headers, navigation, tabs, filters, pages, forms.

**Text**: words with links in them, as one stop. If a control shows the rest of the words, A presses that; otherwise A goes in.

**Opened post**: the post a page is about, known by its time linking to the page itself. Opening it again would do nothing, so its parts are stops of their own, and focus starts on its video.

**Survey**: what there is to go to on the page, and what holds what. It says nothing of where things are: boxes are read when a press asks.

**Next row**: the first row that way with something in the way in it. A press lands in it and nowhere further. In the way is what lies on the lane or under the focus, and every row of the list someone is in. _Avoid_: map, neighbour.

**List**: the innermost container with more than one line of stops in it.

**Floating**: staying on screen while the page scrolls: a header, a bar, a button in a corner. Up and down, it comes after the page.

**Aslant**: with the left stick held between two directions: to the next row, and there one over on that side. The stick has eight directions, the D-pad four.

**Panel**: something laid over the page beside what opened it. Going that way goes into it, whatever is level with the focus.

**Lane**: the column or row the user is travelling in. Passing something wider does not change it.

**Inside**: focus is among a card's own small targets, after going in with X or sideways. On screen: "Peek".

**Dead end**: a press that does nothing although something clickable is visible that way. Always a bug.

**Bar**: the prompts in the corner, always in the order A, B, X, Y, View, Menu, with a video's time before them. Everything Handheld has to say, a hold filling up included, happens there.

**Controls list**: an entry in the quick menu. Every button with what tapping and holding it does where the user is.

**Place**: where the pad is, which decides what its buttons do: page, cursor, video, full screen, the video's buttons.

**Tap** and **hold**: the two things a button can do. Taps act on the page, holds on the browser.

**Focus**: the target the pad points at, marked by the **ring**. Usually, but not always, also the DOM's focused element. _Avoid_: selection.

**Dormant**: Handheld shows nothing because mouse, touch or keyboard was used last. Any pad input wakes it, and a face button, View or a direction does only that.

**Passthrough**: the page itself uses the pad, so Handheld only listens for the **switch**, View and Menu held together. On screen this is "off". _Avoid_: paused, disabled.

**Masking**: hiding the pad from a page that would otherwise react to it while Handheld is in charge.

**Remote**: the layer that turns the pad into a media remote. It opens by itself on a page that is about one video, playing or not, and on moving to that video. View goes to that video from anywhere on the page. _Avoid_: video mode.

**Player**: a video plus the site's controls around it, treated as one target.

**Overlay**: something drawn over the page that takes over the pad and works like a keyboard-driven menu: quick menu, Controls list, launcher.

**Launcher**: the overlay for going somewhere: address, search, tabs, bookmarks.

**Restricted page**: a page of the browser or its store, where extensions cannot run. Tabs, back and the start page still work there.
