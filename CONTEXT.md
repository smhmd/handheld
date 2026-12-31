# Handheld

Browsing any web page with a controller, the way a console or TV interface works.

## Language

**Pad**: the one active controller. _Avoid_: joystick, device.

**Host**: the part that runs in a tab's top frame. It reads the pad, owns the layers and draws the HUD.

**Agent**: the part that runs in every frame. It carries out commands on that frame's document and never reads the pad. _Avoid_: frame script.

**Layer**: one meaning of the buttons (page, cursor, player, keyboard, launcher, menu). The topmost layer gets input first.

**Target**: something on a page that focus can land on. One card or player is one target, even when built from several links.

**Card**: a repeated item on a page, such as a video in a grid or a post in a feed, found by its siblings looking alike, or by the page marking it as an article. Its main target is what A does on it.

**Stop**: where a move can land: a card, or a target that is in no card.

**Map**: how the page is laid out, as rows and columns within each other with the stops as leaves. Built from a **survey**, the one reading of the page it stands on.

**Region**: a part of the page that moves by itself: a shelf that scrolls sideways, a panel, a header that stays.

**Lane**: the column or row the user is travelling in. Passing something wider does not change it.

**Repair**: a press the check of a map had to redirect so that every stop can be reached. Always a flaw in the map.

**Inside**: focus is among a card's own small targets, after stepping in with X or sideways.

**Dead end**: a press that does nothing although something clickable is visible that way. Always a bug.

**Bar**: the prompts in the corner. Everything Handheld has to say, a hold filling up included, happens there.

**Tap** and **hold**: the two things a button can do. Taps act on the page, holds on the browser.

**Focus**: the target the pad points at, marked by the **ring**. Usually, but not always, also the DOM's focused element. _Avoid_: selection.

**Dormant**: Handheld shows nothing because mouse, touch or keyboard was used last. Any pad input wakes it.

**Passthrough**: the page itself uses the pad, so Handheld only listens for the takeover chord. _Avoid_: paused, disabled.

**Masking**: hiding the pad from a page that would otherwise react to it while Handheld is in charge.

**Remote**: the layer that turns the pad into a media remote. It opens by itself on a page that is about one video, playing or not, and on moving to that video.

**Player**: a video plus the site's controls around it, treated as one target.

**Overlay**: something drawn over the page that takes over the pad and works like a keyboard-driven menu: quick menu, launcher.

**Launcher**: the overlay for going somewhere: address, search, tabs, bookmarks.

**Rescue**: reduced controls (tabs, back, launcher) on browser pages where extensions cannot run.
