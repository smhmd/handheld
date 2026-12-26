/**
 * Runs in the page's own world, before its scripts. Notices pages that use the pad themselves, and
 * hides the pad from them while Handheld has it.
 *
 * Many ordinary sites poll the pad: chess sites, trackers, embedded engines that never start. So
 * polling alone proves nothing. A game also reads the buttons, and draws on most of the screen.
 */

/** Reading the pad this often is a loop. Fingerprinting reads it once or twice. */
const CALLS = 40;
const WINDOW_MS = 1500;
const GAME_SHARE = 0.5;

let count = 0;
let since = 0;
let readsInput = false;
let reported = false;
let masked = false;

/** One surface that games draw on, large or locked to the pointer. */
function hasGameSurface(): boolean {
  if (document.pointerLockElement) {
    return true;
  }
  const { fullscreenElement } = document;
  if (fullscreenElement?.matches("canvas") || fullscreenElement?.querySelector("canvas")) {
    return true;
  }
  return Array.from(document.querySelectorAll("canvas")).some((canvas) => {
    const { left, top, right, bottom } = canvas.getBoundingClientRect();
    const width = Math.min(right, innerWidth) - Math.max(left, 0);
    const height = Math.min(bottom, innerHeight) - Math.max(top, 0);
    // An overlay for effects lets clicks through. A game does not.
    const isSurface = getComputedStyle(canvas).pointerEvents !== "none";
    return (
      isSurface && width > 0 && height > 0 && width * height > innerWidth * innerHeight * GAME_SHARE
    );
  });
}

function onPoll(): void {
  if (reported) {
    return;
  }
  const now = performance.now();
  if (now - since > WINDOW_MS) {
    since = now;
    count = 0;
  }
  count += 1;
  if (count === CALLS && readsInput && hasGameSurface()) {
    reported = true;
    document.dispatchEvent(new CustomEvent("handheld:native-pad"));
  }
}

const PAGE_GUARD = Symbol.for("handheld:page");
const pageScope = globalThis as typeof globalThis & Record<symbol, boolean | undefined>;

if (!pageScope[PAGE_GUARD]) {
  pageScope[PAGE_GUARD] = true;
  document.addEventListener("handheld:mask", (event) => {
    masked = event instanceof CustomEvent && event.detail === true;
  });

  // Proxies keep the functions looking native to pages that check.
  // oxlint-disable-next-line typescript/unbound-method -- The proxy passes `this` on.
  Navigator.prototype.getGamepads = new Proxy(Navigator.prototype.getGamepads, {
    apply(target, self, args) {
      onPoll();
      return masked ? [null, null, null, null] : Reflect.apply(target, self, args);
    },
  });

  for (const name of ["buttons", "axes"] as const) {
    // Pages without HTTPS may have no Gamepad at all.
    const property =
      "Gamepad" in window ? Object.getOwnPropertyDescriptor(Gamepad.prototype, name) : undefined;
    if (property?.get) {
      Object.defineProperty(Gamepad.prototype, name, {
        ...property,
        // oxlint-disable-next-line typescript/unbound-method -- The proxy passes `this` on.
        get: new Proxy(property.get, {
          apply(target, self, args) {
            readsInput = true;
            return Reflect.apply(target, self, args);
          },
        }),
      });
    }
  }
}
