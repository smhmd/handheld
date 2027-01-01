import { type FromPage, PORT } from "../shared/messages.ts";
import { type Session } from "./session.ts";

/** What only whoever runs the session can do something about. */
export type OnPage = (
  tabId: number,
  message: Extract<FromPage, { type: "focus-moved" | "pads" }>,
) => void;

/** Lets pages reach the session, for as long as each of them lasts. */
export function openLines(session: Session, onPage: OnPage): void {
  chrome.runtime.onConnect.addListener((port) => {
    const tabId = port.sender?.tab?.id;
    if (port.name !== PORT || tabId === undefined) {
      return;
    }
    const line = { send: (message: unknown) => port.postMessage(message) };
    session.connect(tabId, line);
    port.onMessage.addListener((message: FromPage) => {
      if (message.type === "focus-moved" || message.type === "pads") {
        onPage(tabId, message);
      } else {
        session.hear(tabId, line, message);
      }
    });
    port.onDisconnect.addListener(() => session.disconnect(tabId, line));
  });
}
