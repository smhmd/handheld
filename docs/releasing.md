# Releasing

1. Raise `version` in `package.json`, run `vp run ready`, and commit.
2. Run `vp run pack`. It puts three zips in `release/`.
3. Upload:
   - [Chrome Web Store](https://chrome.google.com/webstore/devconsole): `chrome.zip`.
   - [Firefox Add-ons](https://addons.mozilla.org/developers/): `firefox.zip`, then `source.zip` when it asks for source code, with the notes below.
4. Push `main`.

Neither store accepts the same version number twice.

## Notes for Firefox reviewers

> Requires Node 24 and Vite+ (https://viteplus.dev).
> Build: `vp install`, then `vp run build:release`. Output: `dist/firefox/`.
> The innerHTML warnings come from the unmodified React DOM library.
> Testing needs a game controller: connect one, open any website and press a button.
