import { type PadState } from "../pad/reader.ts";
import { ask, PORT } from "../shared/messages.ts";

/** This page's line to whoever reads the controller. */
export class Link {
  /** What has arrived and nobody has acted on. A short press is over before the next frame. */
  readonly news: PadState[][] = [];
  pads: PadState[] = [];
  onPads: () => void = () => {};
  private port: chrome.runtime.Port | null = null;

  connect(): void {
    if (this.port || !chrome.runtime?.id) {
      return;
    }
    const port = chrome.runtime.connect({ name: PORT });
    this.port = port;
    port.onMessage.addListener((pads: PadState[]) => {
      this.pads = pads;
      this.news.push(pads);
      this.onPads();
    });
    port.onDisconnect.addListener(() => {
      if (chrome.runtime?.lastError) {
        // Nobody was there yet.
      }
      this.port = null;
      this.pads = [];
      this.news.push([]);
      void ask("reader", {}).then((isThere) => {
        if (isThere) {
          this.connect();
        }
      });
    });
  }
}
