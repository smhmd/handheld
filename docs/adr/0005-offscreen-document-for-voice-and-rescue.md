# An offscreen document handles voice and browser pages

Speech recognition in a content script would ask for the microphone on every site, through a prompt a pad cannot press. In an offscreen document it uses the extension's own permission, granted once in settings.

An offscreen document also reports itself visible, so it can read the pad on `chrome://` pages, where content scripts cannot run. It exists only while such a page is in front or voice is on. No standing cost otherwise.
