import { type BrowserContext, type CDPSession, type Page } from "@playwright/test";

import { BUTTONS, type Button } from "../src/pad/buttons.ts";
import { type Reader } from "./reader.ts";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const RING = `() => {
  const ring = [...document.querySelectorAll("handheld-ui")]
    .map((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".ring.on")).find(Boolean);
  if (!ring) return null;
  const { x, y, width, height } = ring.getBoundingClientRect();
  return { x, y, width, height };
}`;

/** Resolves once the present state has been read, and read once more. */
const READ = `new Promise((done) => {
  let count = 0;
  globalThis.reads.push(() => { count += 1; if (count === 2) done(); return count === 2; });
  setTimeout(done, 1500);
})`;

/** And once the page has acted on it and drawn the result. */
const DRAWN = `new Promise((done) => {
  let frames = 0;
  const next = () => { frames += 1; frames === 3 ? done() : requestAnimationFrame(next); };
  requestAnimationFrame(next);
  setTimeout(done, 1500);
})`;

/**
 * A fake controller, in place of the real ones where Handheld reads them. What looks at a page here
 * does it from the extension's own world, so the extension under test is exactly what ships.
 */
export class FakePad {
  private readonly cdp: CDPSession;
  private readonly reader: Reader;
  private readonly held = new Set<Button>();
  private axes = [0, 0, 0, 0];
  private readonly triggers = { lt: 0, rt: 0 };
  /** The extension's execution context in the top frame. It changes with every navigation. */
  private world: number | null = null;
  /** Our own pages draw the controller, so they have to see it too. */
  private isOurs = false;
  id = "Xbox 360 Controller (XInput STANDARD GAMEPAD)";

  private constructor(cdp: CDPSession, reader: Reader) {
    this.cdp = cdp;
    this.reader = reader;
  }

  /** `held`: buttons down as it connects. Browsers only show a controller once one is pressed. */
  static async connect(
    context: BrowserContext,
    reader: Reader,
    page: Page,
    held: Button[] = [],
  ): Promise<FakePad> {
    const cdp = await context.newCDPSession(page);
    const pad = new FakePad(cdp, reader);
    for (const button of held) {
      pad.held.add(button);
    }
    const { frameTree } = await cdp.send("Page.getFrameTree");
    cdp.on("Runtime.executionContextCreated", ({ context: world }) => {
      const isOurPage =
        world.origin.startsWith("chrome-extension:") && world.auxData?.["type"] === "default";
      if (
        (world.name === "Handheld" || isOurPage) &&
        world.auxData?.["frameId"] === frameTree.frame.id
      ) {
        pad.world = world.id;
        pad.isOurs = isOurPage && page.url().startsWith("chrome-extension:");
        void pad.sync();
      }
    });
    await cdp.send("Runtime.enable");
    await page.waitForLoadState();
    await pad.sync();
    return pad;
  }

  /** Runs an expression where the extension runs. */
  async evaluate<T>(expression: string, isPress = false): Promise<T> {
    if (this.world === null) {
      throw new Error("The extension is not running on this page");
    }
    const { result, exceptionDetails } = await this.cdp.send("Runtime.evaluate", {
      contextId: this.world,
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: isPress,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return result.value;
  }

  async tap(button: Button, times = 1): Promise<void> {
    for (let count = 0; count < times; count += 1) {
      this.held.add(button);
      const down = this.state();
      this.held.delete(button);
      await this.pulse(down);
    }
  }

  /** Presses in quick succession, however long this side takes on a busy machine. */
  async burst(button: Button, times: number): Promise<void> {
    const up = this.state();
    this.held.add(button);
    const down = this.state();
    this.held.delete(button);
    await this.reader.evaluate(`(async () => {
      for (let count = 0; count < ${times}; count += 1) {
        globalThis.fakePads = [${down}];
        await ${READ};
        globalThis.fakePads = [${up}];
        await ${READ};
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
    })()`);
    await this.seen();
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

  /** Holds a button long enough for its second action. */
  async hold(button: Button): Promise<void> {
    await this.down(button);
    await new Promise((resolve) => {
      setTimeout(resolve, 1500);
    });
    await this.up(button);
  }

  /** Pushes the left stick one step and lets go. */
  async flick(dir: "up" | "down" | "left" | "right", times = 1): Promise<void> {
    const x = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    const y = dir === "up" ? -1 : dir === "down" ? 1 : 0;
    for (let count = 0; count < times; count += 1) {
      await this.tilt(x, y);
    }
  }

  /** Pushes the left stick anywhere for one step, and lets go. */
  async tilt(x: number, y: number): Promise<void> {
    this.axes = [x, y, 0, 0];
    const pushed = this.state();
    this.axes = [0, 0, 0, 0];
    await this.pulse(pushed);
  }

  async trigger(name: "lt" | "rt", value: number): Promise<void> {
    this.triggers[name] = value;
    await this.sync();
  }

  /** Text of everything Handheld currently draws, with buttons by the name printed on them. */
  hud(): Promise<string> {
    return this.evaluate(`[...document.querySelectorAll("handheld-ui")]
      .flatMap((host) => [...chrome.dom.openOrClosedShadowRoot(host).querySelectorAll(".bar.on, .keyboard, dialog[open]")])
      .map((element) => [element.innerText, ...[...element.querySelectorAll("svg.glyph")].map((glyph) => glyph.getAttribute("aria-label"))].join("\\n")).join("\\n")`);
  }

  holdShown(): Promise<string> {
    return this.evaluate(`[...document.querySelectorAll("handheld-ui")]
      .map((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".bar.on .prompt:has(.ring)")?.innerText ?? "").join("")`);
  }

  keyboardIsOpen(): Promise<boolean> {
    return this.evaluate(`[...document.querySelectorAll("handheld-ui")]
      .some((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".keyboard"))`);
  }

  /** Nothing of ours or the page's is open on top of the page. */
  isPlain(): Promise<boolean> {
    return this.evaluate(`!document.fullscreenElement && !document.querySelector("dialog[open], [popover]:popover-open, [aria-modal=true]")?.checkVisibility()
      && ![...document.querySelectorAll("handheld-ui")].some((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".keyboard, dialog, .cursor.on"))`);
  }

  /** What is typed in the launcher, or null while it is closed. */
  launcherText(): Promise<string | null> {
    return this.evaluate(`[...document.querySelectorAll("handheld-ui")]
      .map((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".launcher input")?.value).find((text) => text !== undefined) ?? null`);
  }

  /** The middle of the free cursor as drawn. */
  cursor(): Promise<{ x: number; y: number }> {
    return this.evaluate(`(() => {
      const cursor = [...document.querySelectorAll("handheld-ui")]
        .map((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".cursor.on")).find(Boolean);
      const { x, y, width, height } = cursor.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    })()`);
  }

  /** Text of the focused item in one of our own menus. */
  menuFocus(): Promise<string> {
    return this.evaluate(`[...document.querySelectorAll("handheld-ui")]
      .map((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector("dialog [data-highlighted] .label")?.innerText ?? "").join("")`);
  }

  /** The focus ring's box as drawn at this instant, or null while it is hidden. */
  ring(): Promise<Box | null> {
    return this.evaluate(`(${RING})()`);
  }

  /** The ring's box on every animation frame for a while. */
  watchRing(ms: number): Promise<(Box | null)[]> {
    return this.evaluate(`new Promise((done) => {
      const boxes = [], end = performance.now() + ${ms};
      const sample = () => { boxes.push((${RING})()); performance.now() < end ? requestAnimationFrame(sample) : done(boxes); };
      requestAnimationFrame(sample);
    })`);
  }

  /** The controller as a page reads it. */
  private state(): string {
    const buttons = BUTTONS.map((name) => {
      const analog = name === "lt" || name === "rt" ? this.triggers[name] : 0;
      const pressed = this.held.has(name) || analog > 0.5;
      return { pressed, touched: pressed, value: this.held.has(name) ? 1 : analog };
    });
    return JSON.stringify({
      id: this.id,
      index: 0,
      connected: true,
      mapping: "standard",
      axes: this.axes,
      buttons,
    });
  }

  private async sync(): Promise<void> {
    await this.show(this.state());
    await this.seen();
  }

  /** Shows a state for one reading, and then the present one. */
  private async pulse(state: string): Promise<void> {
    await this.show(state, true);
    await this.seen();
  }

  private async show(state: string, isBrief = false): Promise<void> {
    await this.click();
    if (this.isOurs) {
      await this.inPage(`navigator.getGamepads = () => [${state}]`);
    }
    await this.reader.evaluate(
      isBrief
        ? `globalThis.fakePads = [${state}]; ${READ}.then(() => { globalThis.fakePads = [${this.state()}]; return ${READ}; })`
        : `globalThis.fakePads = [${state}]; ${READ}`,
    );
    if (this.isOurs && isBrief) {
      // It looks once for every frame, and no finger is quicker than that.
      await this.seen();
      await this.inPage(`navigator.getGamepads = () => [${this.state()}]`);
    }
  }

  /**
   * Chromium counts a press as user activation for a page that reads the controller, so this does.
   * Where the site forbids reading it there is none, nor in the document that reads it for us.
   */
  private async click(): Promise<void> {
    const mayRead = `(() => { try { navigator.getGamepads(); return true; } catch { return false; } })()`;
    if (await this.evaluate<boolean>(mayRead).catch(() => false)) {
      await this.evaluate("0", true).catch(() => {});
    }
  }

  private seen(): Promise<void> {
    return this.inPage(DRAWN);
  }

  private async inPage(expression: string): Promise<void> {
    try {
      await this.evaluate(expression);
    } catch (error) {
      // A press can navigate, which replaces the world underneath it.
      if (!/context|navigat|Target|not running/i.test(String(error))) {
        throw error;
      }
    }
  }
}
