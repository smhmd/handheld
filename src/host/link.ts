import { ask, type FromPage, PORT, type ToPage } from "../shared/messages.ts";

export interface LinkOptions {
  /** Whether the page has the controller for itself. */
  yields: boolean;
  /** As the page was last told, in case the session had to start again. */
  remember: () => { isAwake: boolean; hasCursor: boolean };
  onMessage: (message: ToPage) => void;
  /** The extension was reloaded or turned off, and will not be back for this page. */
  onGone?: () => void;
}

/**
 * This page's line to the session. It opens once the page is first shown, and again whenever it
 * breaks: the page was put away for going back to, or the session had to start over.
 */
export class Link {
  private port: chrome.runtime.Port | null = null;
  private readonly options: LinkOptions;

  constructor(options: LinkOptions) {
    this.options = options;
    // Kept for going back to, a page loses its line, and gets a new one when it is shown again.
    addEventListener("pageshow", () => this.open());
    document.addEventListener("visibilitychange", () => this.open());
    for (const type of ["focus", "blur"]) {
      addEventListener(type, ({ target }) => {
        if (target === window) {
          this.send({ type: "focus-moved" });
        }
      });
    }
    this.open();
  }

  get isOpen(): boolean {
    return this.port !== null;
  }

  get yields(): boolean {
    return this.options.yields;
  }

  set yields(yields: boolean) {
    if (yields !== this.options.yields) {
      this.options.yields = yields;
      this.send({ type: "yields", yields });
    }
  }

  send(message: FromPage): void {
    this.port?.postMessage(message);
  }

  close(): void {
    this.port?.disconnect();
    this.port = null;
  }

  open(): void {
    if (this.port || document.hidden) {
      return;
    }
    if (!chrome.runtime?.id) {
      this.options.onGone?.();
      return;
    }
    const port = chrome.runtime.connect({ name: PORT });
    this.port = port;
    port.onMessage.addListener(this.options.onMessage);
    port.onDisconnect.addListener(() => {
      const wasRefused = chrome.runtime?.lastError !== undefined;
      this.port = null;
      if (IS_FIREFOX && chrome.runtime?.id) {
        // It sleeps when nobody presses anything. The next press opens the line again.
        return;
      }
      void this.reopen(wasRefused);
    });
    this.send({ type: "hello", yields: this.yields, ...this.options.remember() });
  }

  private async reopen(wasRefused: boolean): Promise<void> {
    if (!chrome.runtime?.id) {
      this.options.onGone?.();
    } else if ((await ask("session", {})) === true && (wasRefused || !document.hidden)) {
      this.open();
    }
  }
}
