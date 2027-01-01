import { type PadState } from "../pad/reader.ts";
import { Feedback } from "../session/feedback.ts";
import { openLines } from "../session/lines.ts";
import { Session } from "../session/session.ts";
import { ask, type OffscreenPush } from "../shared/messages.ts";

/**
 * Where the session lives in Chromium: a document that is always visible to the browser, never to
 * anyone else, and belongs to no site. So no site can keep the controller from it, and it is there
 * before, between and after pages.
 */

/** Animation frames do not run here, so this reads on a timer. */
const READ_MS = 4;

const feedback = new Feedback();
const pads = (): (PadState | null)[] => navigator.getGamepads();

const session = new Session({
  act: async (action) => (await ask("act", { action })) ?? { isDone: false, front: null },
  confirm: () => void ask("session", {}),
  used: (padId) => void ask("pad-used", { padId }),
  cue: (cue, settings, padIndex) =>
    feedback.play(cue, settings, navigator.getGamepads()[padIndex] ?? null),
});

let timer = 0;

/** Nothing is read while no window of this browser has focus. A game beside it has the controller. */
function readWhileListening(): void {
  if (!session.isListening) {
    clearInterval(timer);
    timer = 0;
  } else if (timer === 0) {
    timer = window.setInterval(() => session.read(pads(), performance.now()), READ_MS);
  }
}

chrome.runtime.onMessage.addListener((message: OffscreenPush) => {
  if (message.to === "offscreen") {
    session.setSettings(message.settings);
    session.setFront(message.front);
    readWhileListening();
  }
});
openLines(session, () => void ask("session", {}));
void ask("session", {});
