import { ask } from "../shared/messages.ts";

/**
 * Child frames introduce themselves to their parent, so an <iframe> element can be matched to the
 * frame id the service worker addresses. The page cannot forge this: the worker only knows nonces
 * that an agent registered, and uses each one once.
 */

const KEY = "handheldFrame";
const frameIds = new WeakMap<object, number>();

function nonceIn(data: unknown): string | null {
  if (typeof data !== "object" || data === null || !(KEY in data)) {
    return null;
  }
  const nonce = data[KEY];
  return typeof nonce === "string" ? nonce : null;
}

async function introduce(): Promise<void> {
  const nonce = crypto.randomUUID();
  await ask("announce-frame", { nonce });
  parent.postMessage({ [KEY]: nonce }, "*");
}

export function connectFrames(): void {
  // Registered before any page script runs, so the page never sees these messages.
  addEventListener(
    "message",
    (event) => {
      const nonce = nonceIn(event.data);
      if (nonce === null) {
        return;
      }
      event.stopImmediatePropagation();
      const { source } = event;
      void ask("resolve-frame", { nonce }).then((frameId) => {
        if (frameId !== null && source) {
          frameIds.set(source, frameId);
        }
      });
    },
    true,
  );
  if (window !== top) {
    void introduce();
    addEventListener("pageshow", (event) => {
      if (event.persisted) {
        void introduce();
      }
    });
  }
}

export function frameIdOf(element: Element): number | null {
  const frame = element instanceof HTMLIFrameElement ? element.contentWindow : null;
  return (frame && frameIds.get(frame)) ?? null;
}
