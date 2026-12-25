import { type BrowserContext, type CDPSession, type Page } from "@playwright/test";

import { BUTTONS, type Button } from "../src/pad/buttons.ts";
import { CARRY_OVER_MS } from "../src/pad/reader.ts";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A fake controller. It replaces `getGamepads` only in the extension's own world, where the page
 * cannot see it, so the extension under test is exactly what ships.
 */
export class FakePad {
  private readonly cdp: CDPSession;
  private readonly held = new Set<Button>();
  private axes = [0, 0, 0, 0];
  private readonly triggers = { lt: 0, rt: 0 };
  /** The extension's execution context in the top frame. It changes with every navigation. */
  private world: number | null = null;
  id = "Xbox 360 Controller (XInput STANDARD GAMEPAD)";

  private constructor(cdp: CDPSession) {
    this.cdp = cdp;
  }

  static async connect(context: BrowserContext, page: Page): Promise<FakePad> {
    const cdp = await context.newCDPSession(page);
    const pad = new FakePad(cdp);
    const { frameTree } = await cdp.send("Page.getFrameTree");
    cdp.on("Runtime.executionContextCreated", ({ context: world }) => {
      const isOurs =
        world.name === "Pad Mode" ||
        (world.origin.startsWith("chrome-extension:") && world.auxData?.["type"] === "default");
      if (isOurs && world.auxData?.["frameId"] === frameTree.frame.id) {
        pad.world = world.id;
        void pad.sync(true);
      }
    });
    await cdp.send("Runtime.enable");
    // Presses right after a page appears count as left over from the page before. Timed inside the
    // page, which can lag behind on a busy machine.
    await page.waitForLoadState();
    await pad.evaluate(`new Promise((done) => setTimeout(done, ${CARRY_OVER_MS + 100}))`);
    await pad.sync();
    return pad;
  }

  /** Runs an expression where the extension runs. */
  async evaluate<T>(expression: string): Promise<T> {
    if (this.world === null) {
      throw new Error("The extension is not running on this page");
    }
    const { result, exceptionDetails } = await this.cdp.send("Runtime.evaluate", {
      contextId: this.world,
      expression,
      awaitPromise: true,
      returnByValue: true,
      // Chromium counts a real button press as user activation, so this one does too.
      userGesture: true,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return result.value;
  }

  async tap(button: Button, times = 1): Promise<void> {
    for (let count = 0; count < times; count += 1) {
      await this.down(button);
      await this.up(button);
    }
  }

  async down(...buttons: Button[]): Promise<void> {
    for (const button of buttons) {
      this.held.add(button);
    }
    await this.sync();
  }

  async up(...buttons: Button[]): Promise<void> {
    for (const button of buttons) {
      this.held.delete(button);
    }
    await this.sync();
  }

  async sticks(axes: { lx?: number; ly?: number; rx?: number; ry?: number }): Promise<void> {
    this.axes = [axes.lx ?? 0, axes.ly ?? 0, axes.rx ?? 0, axes.ry ?? 0];
    await this.sync();
  }

  async trigger(name: "lt" | "rt", value: number): Promise<void> {
    this.triggers[name] = value;
    await this.sync();
  }

  /** Text of everything Pad Mode currently draws. */
  hud(): Promise<string> {
    return this.evaluate(`[...document.querySelectorAll("pad-mode-ui")]
      .flatMap((host) => [...chrome.dom.openOrClosedShadowRoot(host).querySelectorAll(".bar.on, .toast.on, .keyboard, dialog[open]")])
      .map((element) => element.innerText).join("\\n")`);
  }

  /** Text of the focused item in one of our own menus. */
  menuFocus(): Promise<string> {
    return this.evaluate(`[...document.querySelectorAll("pad-mode-ui")]
      .map((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector("dialog .item.focus")?.innerText ?? "").join("")`);
  }

  /** The focus ring's box, or null while it is hidden. */
  ring(): Promise<Box | null> {
    return this.evaluate(`(() => {
      const ring = [...document.querySelectorAll("pad-mode-ui")]
        .map((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".ring.on")).find(Boolean);
      if (!ring) return null;
      const { x, y, width, height } = ring.getBoundingClientRect();
      return { x, y, width, height };
    })()`);
  }

  private async sync(connect = false): Promise<void> {
    const buttons = BUTTONS.map((name) => {
      const analog = name === "lt" || name === "rt" ? this.triggers[name] : 0;
      const pressed = this.held.has(name) || analog > 0.5;
      return { pressed, touched: pressed, value: this.held.has(name) ? 1 : analog };
    });
    const pad = {
      id: this.id,
      index: 0,
      connected: true,
      mapping: "standard",
      axes: this.axes,
      buttons,
    };
    const change = `globalThis.fakePad = ${JSON.stringify(pad)};`;
    const setup = `
      globalThis.padReads = [];
      navigator.getGamepads = () => {
        globalThis.padReads = globalThis.padReads.filter((read) => !read());
        return [globalThis.fakePad];
      };
      dispatchEvent(new Event("gamepadconnected"));`;
    // Resolves once this state has been read and acted on, however slow the machine is.
    const seen = `new Promise((done) => {
      let reads = 0;
      globalThis.padReads.push(() => { reads += 1; if (reads === 3) done(); return reads === 3; });
      setTimeout(done, 1500);
    })`;
    try {
      await this.evaluate(change + (connect ? setup : seen));
    } catch (error) {
      // A press can navigate, which replaces the world underneath it. The new one syncs itself.
      if (!/context|navigat|Target/i.test(String(error))) {
        throw error;
      }
    }
  }
}
