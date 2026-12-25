import { type Page } from "@playwright/test";

import { BUTTONS, type Button } from "../src/pad/buttons.ts";
import { expect, test } from "./extension.ts";
import { media } from "./media.ts";
import { type FakePad } from "./pad.ts";
import { random } from "./random.ts";

/**
 * Presses random buttons on a page with a bit of everything, and checks after each step that Pad
 * Mode is still in a sane state. Failures name the seed and the inputs, so they can be replayed:
 * FUZZ_SEEDS=7 vp run test:e2e fuzz, or a range such as FUZZ_SEEDS=100-150 to search for more.
 */

const [from = 1, to = from] = (process.env["FUZZ_SEEDS"] ?? "1-6").split("-").map(Number);
const SEEDS = Array.from({ length: to - from + 1 }, (_, index) => from + index);
const STEPS = 70;

/** Tab actions would leave the page under test. They have their own tests. */
const SAFE = BUTTONS.filter((button) => button !== "lb" && button !== "rb");

const kitchenSink = `<!doctype html><title>Everything</title><style>body{margin:0;font:16px sans-serif}
  header{position:sticky;top:0;background:#eee;padding:10px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
  .card{border:1px solid #999;padding:8px}.row{display:flex;overflow-x:auto;gap:10px;width:600px}.row a{flex:0 0 200px;height:80px;background:#dde}
  #player{position:relative;width:640px;height:360px;background:#000}video{width:100%;height:100%}</style>
  <header><a href="#home">Home</a> <a href="#about">About</a> <input type="search" aria-label="Search"></header>
  <main><h1>Everything</h1><p>Text with <a href="#in-text">a link</a> inside.</p>
  <button id="open" onclick="box.showModal()">Open dialog</button> <button onclick="layer.hidden=false">Open layer</button>
  <button popovertarget="pop">Popover</button><div id="pop" popover><button>In popover</button></div>
  <dialog id="box"><button onclick="box.close()">Close</button><input aria-label="In dialog"></dialog>
  <div id="layer" hidden style="position:fixed;inset:0;background:#0009"><div role="dialog" aria-modal="true" style="margin:80px;padding:40px;background:#fff">
  <button aria-label="Close" onclick="layer.hidden=true">x</button> <a href="#l">Layer link</a></div></div>
  <form onsubmit="event.preventDefault()"><input aria-label="Name"><textarea aria-label="Bio"></textarea>
  <select aria-label="Size"><option>S</option><option>M</option></select><label>Loud <input type="checkbox"></label>
  <input type="range" aria-label="Level"><div contenteditable="true" style="border:1px solid">Rich</div></form>
  <div class="row">${Array.from({ length: 9 }, (_, i) => `<a href="#r${i}">Row ${i}</a>`).join("")}</div>
  <div id="player"><video></video><button aria-label="Full screen" onclick="document.fullscreenElement?document.exitFullscreen():player.requestFullscreen()">[]</button></div>
  <div class="grid">${Array.from({ length: 20 }, (_, i) => `<div class="card"><a href="#c${i}"><h3>Card ${i}</h3></a><button onclick="this.closest('.card').remove()">Remove</button></div>`).join("")}</div>
  <iframe srcdoc="<button>In frame</button><p><input aria-label='Frame field'></p>" width="400" height="120"></iframe>
  <p style="height:1500px">Long text</p><footer><a href="#end">End</a></footer></main>${media}
  <script>// Something to go back to, so that B stays on this page.
  for (let i = 0; i < 200; i += 1) history.pushState(null, "", "#" + i);</script>`;

/** Watches for errors, and keeps the menu's tab actions from ending the test early. */
const FENCE = `if (!globalThis.padErrors) {
  globalThis.padErrors = [];
  addEventListener("error", (event) => padErrors.push("error: " + (event.error?.stack ?? event.message)));
  addEventListener("unhandledrejection", (event) => padErrors.push("rejection: " + (event.reason?.stack ?? event.reason)));
  const send = chrome.runtime.sendMessage.bind(chrome.runtime);
  chrome.runtime.sendMessage = (message) => message.type === "tab" ? Promise.resolve(null) : send(message);
}`;

/** What must hold whatever was pressed. Runs where the extension runs, so it can see everything. */
const PROBLEMS = `(() => {
  ${FENCE}
  const roots = [...document.querySelectorAll("pad-mode-ui")].map((host) => chrome.dom.openOrClosedShadowRoot(host));
  const count = (selector) => roots.reduce((sum, root) => sum + root.querySelectorAll(selector).length, 0);
  const problems = [...globalThis.padErrors];
  if (count(".keyboard") > 1) problems.push("two keyboards");
  if (count("dialog") > 1) problems.push("two dialogs: " + roots.flatMap((root) => [...root.querySelectorAll("dialog")]).map((dialog) => dialog.innerText.slice(0, 40).replaceAll("\\n", " ")).join(" + "));
  if (count("[role=menu]") && count("[role=menu] [data-highlighted]") > 1) problems.push("menu with two highlights");
  if (count(".keyboard") && count(".keyboard .focus") !== 1) problems.push("keyboard without one focus");
  if (count(".cursor.on") && count("dialog")) problems.push("cursor under a menu");
  if (count(".bar") > 1) problems.push("two prompt bars");
  const ring = roots.map((root) => root.querySelector(".ring.on")).find(Boolean);
  if (ring && getComputedStyle(ring).visibility === "visible") {
    const boxes = [...ring.children].map((piece) => piece.getBoundingClientRect());
    if (boxes.some((box) => !Number.isFinite(box.x) || box.width < 0)) problems.push("broken ring");
  }
  return problems;
})()`;

async function step(pad: FakePad, page: Page, next: () => number): Promise<string> {
  const kind = next();
  const button: Button = SAFE[Math.floor(next() * SAFE.length)] ?? "a";
  if (kind < 0.35) {
    const dir = (["up", "down", "left", "right"] as const)[Math.floor(next() * 4)] ?? "down";
    if (next() < 0.5) {
      await pad.tap(dir);
    } else {
      await pad.flick(dir);
    }
    return `move ${dir}`;
  }
  if (kind < 0.8) {
    await pad.tap(button);
    return button;
  }
  if (kind < 0.88) {
    const other = SAFE[Math.floor(next() * SAFE.length)] ?? "b";
    await pad.down(button, other);
    await pad.up(button, other);
    return `${button}+${other}`;
  }
  if (kind < 0.95) {
    await pad.sticks({ lx: next() * 2 - 1, ly: next() * 2 - 1, ry: next() * 2 - 1 });
    await page.waitForTimeout(60);
    await pad.sticks({});
    return "sticks";
  }
  await page.mouse.move(next() * 900, next() * 600);
  await page.mouse.move(next() * 900, next() * 600);
  return "mouse";
}

for (const seed of SEEDS) {
  test(`random input leaves nothing broken, seed ${seed}`, async ({ openTestPage, connectPad }) => {
    test.setTimeout(40_000);
    const page = await openTestPage(kitchenSink);
    const pad = await connectPad(page);
    await pad.evaluate(PROBLEMS);
    const next = random(seed);
    const trail: string[] = [];
    for (let count = 0; count < STEPS; count += 1) {
      trail.push(await step(pad, page, next));
      // The menu can reload the page, which takes a moment to come back.
      const problems = await pad.evaluate<string[]>(PROBLEMS).catch(async () => {
        await page.waitForLoadState();
        await page.waitForTimeout(400);
        return pad.evaluate<string[]>(PROBLEMS);
      });
      expect(problems, `after ${trail.join(", ")}`).toEqual([]);
    }

    // However it got here, B must always lead back out to the plain page.
    await pad.up(...BUTTONS);
    await pad.sticks({});
    for (let press = 0; press < 10; press += 1) {
      if (await pad.isPlain()) {
        break;
      }
      await pad.tap("b");
      await page.waitForTimeout(200);
    }
    expect(await pad.isPlain(), `stuck after ${trail.join(", ")}`).toBe(true);
    // The menu may have given the controller to the page. Holding both takes it back.
    const isGivenAway = await pad.evaluate<boolean>(
      `chrome.storage.local.get("settings").then(({ settings }) => settings?.sites?.[location.hostname] === "off")`,
    );
    if (isGivenAway) {
      await pad.down("view", "menu");
      await page.waitForTimeout(900);
      await pad.up("view", "menu");
    }
    // And the pad still moves focus, once past any long text. Inside the frame, the ring is its own.
    const isFocused = async () =>
      (await pad.ring()) !== null ||
      (await page.evaluate(() => document.activeElement?.localName === "iframe"));
    for (let press = 0; press < 8; press += 1) {
      await pad.tap("down");
      if (await isFocused()) {
        break;
      }
    }
    expect(await isFocused(), `no focus after ${trail.join(", ")}`).toBe(true);
  });
}
