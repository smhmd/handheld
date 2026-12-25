# Drive pages with DOM events, not chrome.debugger

`chrome.debugger` would give trusted input, but it shows a permanent "started debugging this browser" bar, a real cost on a 7" screen, and conflicts with DevTools. Untrusted events cover nearly everything because Chromium counts a pad button press as user activation for the frame that calls `getGamepads()`, content scripts included, so fullscreen, playback with sound and pickers work.

What it costs: CSS `:hover` cannot be triggered, so readable `:hover` rules are mirrored onto an attribute. Native popups (`<select>`, date pickers, permission prompts, `alert`) cannot be driven, so `<select>` gets our own picker and the rest needs touch.
