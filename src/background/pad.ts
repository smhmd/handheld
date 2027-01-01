import { openLines } from "../session/lines.ts";
import { Session } from "../session/session.ts";
import { type Acted, type OffscreenPush, type TabAction } from "../shared/messages.ts";
import { loadSettings, onSettingsChange } from "../shared/settings.ts";
import { findFront, frontTab, onFrontChange } from "./front.ts";
import { pushLog } from "./log.ts";
import { runTabAction } from "./tabs.ts";

/**
 * Keeps the session going and tells it what is in front. In Chromium it is in an offscreen document.
 * Firefox has none, so there it is right here, and the page in front says what the controller does.
 */

let session: Session | null = null;
let opening: Promise<void> | null = null;

async function open(): Promise<void> {
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["DOM_SCRAPING"],
      justification: "Reads the controller, which pages may not allow or may not be able to.",
    });
  }
}

let telling: Promise<void> = Promise.resolve();

/** In order, or the session could be left with an earlier answer. */
export function refreshSession(): Promise<void> {
  telling = telling
    .then(async () => {
      if (!session) {
        opening ??= open().finally(() => {
          opening = null;
        });
        await opening;
      }
      const [front, settings] = await Promise.all([findFront(), loadSettings()]);
      if (session) {
        session.setSettings(settings);
        session.setFront(front);
      } else {
        const message: OffscreenPush = { to: "offscreen", front, settings };
        await chrome.runtime.sendMessage(message);
      }
    })
    .catch(() => {});
  return telling;
}

/** Does something for the session, to what is in front at this moment. */
export async function act(action: TabAction): Promise<Acted> {
  const tab = await frontTab();
  if (import.meta.env.MODE !== "production") {
    void pushLog({ weight: 1, text: `tab ${action.type}`, ...(tab?.url ? { page: tab.url } : {}) });
  }
  const isDone = tab !== null && (await runTabAction(action, tab)) !== false;
  return { isDone, front: await findFront() };
}

export async function notePad(padId: string): Promise<void> {
  await chrome.storage.session.set({ padId });
}

export function startSession(): void {
  if (IS_FIREFOX) {
    const own = new Session({
      act,
      confirm: () => void refreshSession(),
      used: (padId) => void notePad(padId),
      // Firefox cannot make a controller vibrate.
      cue: () => {},
    });
    session = own;
    openLines(own, (tabId, message) => {
      if (message.type === "focus-moved") {
        void refreshSession();
      } else {
        // A press can be what started all this, and then it is not known yet what is in front.
        void telling.then(() => {
          if (own.isInFront(tabId)) {
            own.read(message.pads, performance.now());
          }
        });
      }
    });
  }
  onFrontChange(() => void refreshSession());
  onSettingsChange(() => void refreshSession());
  chrome.runtime.onStartup.addListener(() => void refreshSession());
  void refreshSession();
}
