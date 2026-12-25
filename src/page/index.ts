/**
 * Runs in the page's own world, before its scripts. Notices pages that use the pad themselves, and
 * hides the pad from them while Pad Mode has it.
 */

/** Reading the pad this often is a game loop. Fingerprinting reads it once or twice. */
const CALLS = 40;
const WINDOW_MS = 1500;

let count = 0;
let since = 0;
let reported = false;
let masked = false;

document.addEventListener("pad-mode:mask", (event) => {
  masked = event instanceof CustomEvent && event.detail === true;
});

// A proxy keeps the function looking native to pages that check.
// oxlint-disable-next-line typescript/unbound-method -- The proxy passes `this` on.
Navigator.prototype.getGamepads = new Proxy(Navigator.prototype.getGamepads, {
  apply(target, self, args) {
    if (!reported) {
      const now = performance.now();
      if (now - since > WINDOW_MS) {
        since = now;
        count = 0;
      }
      count += 1;
      if (count >= CALLS) {
        reported = true;
        document.dispatchEvent(new CustomEvent("pad-mode:native-pad"));
      }
    }
    return masked ? [null, null, null, null] : Reflect.apply(target, self, args);
  },
});
