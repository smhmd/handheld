# Pad Mode

Browsing any web page with a controller, the way a console or TV interface works.

## Language

**Pad**: the one active controller. _Avoid_: joystick, device.

**Host**: the part that runs in a tab's top frame. It reads the pad, owns the layers and draws the HUD.

**Agent**: the part that runs in every frame. It carries out commands on that frame's document and never reads the pad. _Avoid_: frame script.

**Layer**: one meaning of the buttons (page, cursor, player, keyboard, launcher, menu). The topmost layer gets input first.

**Target**: something on a page that focus can land on. One card or player is one target, even when built from several links.

**Focus**: the target the pad points at, marked by the **ring**. Usually, but not always, also the DOM's focused element. _Avoid_: selection.

**Dormant**: Pad Mode shows nothing because mouse, touch or keyboard was used last. Any pad input wakes it.

**Passthrough**: the page itself uses the pad, so Pad Mode only listens for the takeover chord. _Avoid_: paused, disabled.

**Masking**: hiding the pad from a page that would otherwise react to it while Pad Mode is in charge.

**Player**: a video plus the site's controls around it, treated as one target.

**Launcher**: the overlay for going somewhere: address, search, tabs, bookmarks.

**Rescue**: reduced controls (tabs, back, launcher) on browser pages where extensions cannot run.
