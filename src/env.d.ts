/** True in the Firefox build. Replaced at build time, so the other browser's code is dropped. */
declare const IS_FIREFOX: boolean;

interface Element {
  /** Firefox only, for extensions: its counterpart to `chrome.dom.openOrClosedShadowRoot`. */
  readonly openOrClosedShadowRoot?: ShadowRoot | null;
}
