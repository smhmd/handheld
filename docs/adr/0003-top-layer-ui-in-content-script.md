# In-page UI lives in a closed shadow root, in the top layer

The HUD must appear over fullscreen video and modal dialogs, so it is a manual popover, raised again whenever something else enters the top layer. Overlays are modal `<dialog>`s, because everything outside a fullscreen or modal element is inert. The shadow root is closed because the launcher lists open tabs and history, which a page must not be able to read.

The overlays (quick menu, launcher, help) are React and Base UI, for keyboard and screen reader behaviour we would otherwise have to rebuild. To them the pad is a keyboard: it sends arrow keys and Enter. At about 390 kB they are too heavy for every page, so they are a separate bundle that the service worker injects once a pad is in use. What is needed at once (ring, prompts, on-screen keyboard, cursor) stays plain DOM in the content script. The keyboard cannot be a focusable widget anyway, since it must leave the focus in the field.

Considered: an extension-page iframe. Rejected for its load delay, and because it goes inert under a page's modal.

Tried and dropped: a ring built from eight composited pieces, which looked broken in use. One bordered element, moved each frame, is simpler and smooth enough.
