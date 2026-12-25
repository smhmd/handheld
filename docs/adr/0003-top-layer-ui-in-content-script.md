# In-page UI is plain DOM in a closed shadow root, in the top layer

The HUD must appear over fullscreen video and modal dialogs, so it is a manual popover, raised again whenever something else enters the top layer. Overlays that take text are modal `<dialog>`s, because everything outside a fullscreen or modal element is inert. It is hand-written DOM, since React would add about 200 kB to every page; React stays on the options and popup pages.

Considered: an extension-page iframe. Rejected for its load delay, and because it goes inert under a page's modal.
