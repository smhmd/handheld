import { ask } from "../shared/messages.ts";

let isStarted = false;

/**
 * Starts Handheld on this page, as on any website. Not before the controller has been tried out:
 * until then, every button may be pressed without closing or switching tabs.
 */
export async function startEngine(padId: string | null): Promise<void> {
  if (isStarted) {
    return;
  }
  isStarted = true;
  if (padId !== null) {
    // So it carries on with the controller, as it does from one page to the next.
    await ask("awake", { awake: true, padId });
  }
  for (const src of ["/overlays.js", "/content.js"]) {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    document.body.append(script);
  }
}
