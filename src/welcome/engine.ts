import { Link } from "../host/link.ts";

/** Until the engine has the controller, this page does, so that every button can be tried out. */
const line = new Link({
  yields: true,
  remember: () => ({ isAwake: false, hasCursor: false }),
  onMessage: () => {},
});

let isStarted = false;

/**
 * Starts Handheld on this page, as on any website. Not before the controller has been tried out:
 * until then, every button may be pressed without closing or switching tabs.
 */
export function startEngine(isPadInUse: boolean): void {
  if (isStarted) {
    return;
  }
  isStarted = true;
  if (isPadInUse) {
    // So it carries on with the controller, as it does from one page to the next.
    document.documentElement.dataset["pad"] = "in-use";
  }
  line.close();
  for (const src of ["/overlays.js", "/content.js"]) {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    document.body.append(script);
  }
}
