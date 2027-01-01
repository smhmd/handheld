import { type BrowserContext, type CDPSession } from "@playwright/test";

/**
 * The document that reads the controller. Playwright does not show it, so this talks to it directly.
 * It starts without a controller, real ones included: whoever is at this computer may be using one.
 */

const NO_PADS = `if (!globalThis.reads) {
  globalThis.fakePads = [];
  globalThis.reads = [];
  navigator.getGamepads = () => {
    globalThis.reads = globalThis.reads.filter((read) => !read());
    return globalThis.fakePads;
  };
}`;

interface Answer {
  id: number;
  result?: {
    result: { value?: unknown };
    exceptionDetails?: { text: string; exception?: { description?: string } };
  };
}

export class Reader {
  private readonly cdp: CDPSession;
  private session: string | null = null;
  private count = 0;
  private readonly waiting = new Map<number, (answer: Answer) => void>();

  private constructor(cdp: CDPSession) {
    this.cdp = cdp;
    cdp.on("Target.receivedMessageFromTarget", ({ message }) => {
      const answer: Answer = JSON.parse(message);
      this.waiting.get(answer.id)?.(answer);
      this.waiting.delete(answer.id);
    });
    cdp.on("Target.detachedFromTarget", ({ sessionId }) => {
      if (sessionId === this.session) {
        this.session = null;
      }
    });
  }

  static async of(context: BrowserContext): Promise<Reader> {
    const browser = context.browser();
    if (!browser) {
      throw new Error("No browser to talk to");
    }
    const reader = new Reader(await browser.newBrowserCDPSession());
    await reader.evaluate("0");
    return reader;
  }

  private async attach(): Promise<string> {
    for (let tries = 0; tries < 100; tries += 1) {
      const { targetInfos } = await this.cdp.send("Target.getTargets", { filter: [{}] });
      const target = targetInfos.find(
        ({ url, type }) => url.endsWith("/offscreen.html") && type !== "tab",
      );
      if (target) {
        const { sessionId } = await this.cdp.send("Target.attachToTarget", {
          targetId: target.targetId,
          flatten: false,
        });
        this.session = sessionId;
        await this.ask(NO_PADS, sessionId);
        return sessionId;
      }
      await new Promise((resolve) => {
        setTimeout(resolve, 30);
      });
    }
    throw new Error("Nobody reads the controller");
  }

  private async ask(expression: string, sessionId: string): Promise<unknown> {
    this.count += 1;
    const id = this.count;
    const answer = new Promise<Answer>((resolve) => {
      this.waiting.set(id, resolve);
    });
    await this.cdp.send("Target.sendMessageToTarget", {
      sessionId,
      message: JSON.stringify({
        id,
        method: "Runtime.evaluate",
        params: { expression, awaitPromise: true, returnByValue: true },
      }),
    });
    const { result } = await answer;
    if (result?.exceptionDetails) {
      const { exception, text } = result.exceptionDetails;
      throw new Error(exception?.description ?? text);
    }
    return result?.result.value;
  }

  async evaluate(expression: string): Promise<unknown> {
    return this.ask(expression, this.session ?? (await this.attach()));
  }
}
