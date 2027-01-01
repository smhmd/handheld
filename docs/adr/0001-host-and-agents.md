# A host in the top frame commands an agent in every frame

Consent banners, embedded players and sign-in forms often sit in cross-origin iframes, so focus has to cross frame boundaries. The top frame's host is told what was pressed ([ADR 0010](0010-one-session-for-the-controller.md)) and sends commands; an agent in each frame, the top one included, carries them out and reports back. Commands to other frames go through the service worker, addressed by `frameId`, because `postMessage` would let a page forge clicks inside someone else's iframe. Analog scrolling sends a velocity only when it changes, so the extra hop does not cost smoothness.

Considered: every frame polling the pad itself. Rejected because a frame's permissions policy can block the Gamepad API, and frames would need to agree on who acts.
