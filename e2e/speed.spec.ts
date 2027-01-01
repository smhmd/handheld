import { expect, test } from "./extension.ts";
import { type FakePad } from "./pad.ts";

/** Asking what is at a point is slow on pages with many layers. Makes it so here, and counts. */
const slowDown = (pad: FakePad) =>
  pad.evaluate(`(() => {
    const ask = document.elementFromPoint.bind(document);
    globalThis.asked = 0;
    document.elementFromPoint = (x, y) => {
      globalThis.asked += 1;
      for (const end = performance.now() + 0.3; performance.now() < end; );
      return ask(x, y);
    };
  })()`);
const asked = (pad: FakePad) => pad.evaluate<number>("globalThis.asked");

const page = `<!doctype html><title>Layers</title><style>body{margin:0;height:4000px}.go{cursor:pointer;width:200px;height:60px;margin:20px}</style>
  <main><button style="width:200px;height:60px;margin:20px">First</button>
  <div class="go" id="plain" onmouseenter="document.title='plain'">Plain</div>
  <x-box><div class="go" id="slotted" onmouseenter="document.title='slotted'">Slotted</div></x-box>
  <x-box></x-box></main>
  <script>customElements.define("x-box", class extends HTMLElement { connectedCallback() {
    this.attachShadow({ mode: "closed" }).innerHTML = this.childElementCount || this.nextElementSibling
      ? "<section><slot></slot></section>"
      : '<div style="cursor:pointer;width:200px;height:60px;margin:20px" onmouseenter="document.title=\\'shadow\\'">Shadow</div>'; } })</script>`;

test("buttons known only by their cursor are found on a slow page without searching all of it", async ({
  openTestPage,
  connectPad,
}) => {
  const opened = await openTestPage(page);
  const pad = await connectPad(opened);
  await pad.tap("down");
  await slowDown(pad);
  for (const title of ["plain", "slotted", "shadow"]) {
    await pad.tap("down");
    await expect(opened).toHaveTitle(title);
  }
  // Searching point by point asks 384 times for every move.
  expect(await asked(pad)).toBeLessThan(384);
});

test("a wobbling trigger scrolls without searching the page", async ({
  openTestPage,
  connectPad,
}) => {
  const cards = Array.from(
    { length: 40 },
    (_, i) =>
      `<div style="height:200px"><a href="#${i}">Story ${i}</a> <button>More</button></div>`,
  ).join("");
  const opened = await openTestPage(`<!doctype html><title>Feed</title><main>${cards}</main>`);
  const pad = await connectPad(opened);
  await pad.tap("down");
  await opened.waitForTimeout(500);
  await slowDown(pad);
  for (let step = 0; step < 12; step += 1) {
    await pad.trigger("rt", 0.5 + (step % 4) / 10);
  }
  expect(await opened.evaluate(() => scrollY)).toBeGreaterThan(50);
  expect(await asked(pad)).toBeLessThan(100);
});

test("moving on a page that has not changed does not read it again", async ({
  openTestPage,
  connectPad,
}) => {
  const cards = Array.from(
    { length: 300 },
    (_, i) => `<div style="height:60px"><p><a id="s${i}" href="#${i}">Story ${i}</a></p></div>`,
  ).join("");
  const opened = await openTestPage(`<!doctype html><title>Still</title><main>${cards}</main>`);
  const pad = await connectPad(opened);
  await pad.tap("down", 2);
  await pad.evaluate(`(() => {
    const read = globalThis.getComputedStyle;
    globalThis.styles = 0;
    globalThis.getComputedStyle = (...given) => { globalThis.styles += 1; return read(...given); };
  })()`);
  // Once focus rests the page may have changed by being hovered, and is read again.
  await pad.burst("down", 4);
  await expect(opened.locator("#s5")).toBeFocused();
  // Fewer than there are elements on the page, for four presses together.
  expect(await pad.evaluate<number>("globalThis.styles")).toBeLessThan(900);
  // Something new is noticed all the same.
  await opened.evaluate(() => {
    document
      .querySelector("#s5")
      ?.closest("div")
      ?.insertAdjacentHTML("afterend", '<p><a id="new" href="#new">Just in</a></p>');
  });
  await pad.tap("down");
  await expect(opened.locator("#new")).toBeFocused();
});
