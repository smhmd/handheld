import { type PadState } from "../pad/reader.ts";
import { Feedback } from "../session/feedback.ts";
import { openLines } from "../session/lines.ts";
import { type Pace, Session } from "../session/session.ts";
import { ask, type OffscreenPush } from "../shared/messages.ts";

/**
 * Where the session lives in Chromium: a document that is always visible to the browser, never to
 * anyone else, and belongs to no site. So no site can keep the controller from it, and it is there
 * before, between and after pages.
 */

/**
 * How long until the next look, in milliseconds. Animation frames do not run here. In use, a press
 * should be felt at once. Otherwise somebody may be reading or watching for an hour, on a battery.
 */
const WAIT: Record<Pace, number> = { "in-use": 4, resting: 16, absent: 50 };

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
function read(): void {
  timer = session.isListening
    ? window.setTimeout(read, WAIT[session.read(pads(), performance.now())])
    : 0;
}

chrome.runtime.onMessage.addListener((message: OffscreenPush) => {
  if (message.to === "offscreen") {
    session.setSettings(message.settings);
    session.setFront(message.front);
    if (timer === 0) {
      read();
    }
  }
});
openLines(session, () => void ask("session", {}));
void ask("session", {});
