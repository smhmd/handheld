import { crawl } from "./crawl.ts";
import { expect, test } from "./extension.ts";

test("settings: every row gets focus, in order, and nothing is a dead end", async ({
  context,
  extensionId,
  connectPad,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const pad = await connectPad(page);
  await pad.tap("down");
  const { deadEnds, stops } = await crawl(page, pad, { steps: 12, sideways: false });
  expect(deadEnds).toEqual([]);
  expect(stops.slice(0, 11)).toEqual([
    "Test vibration",
    "Sounds",
    "Button prompts",
    "On-screen keyboard",
    "Voice typing",
    "Size",
    "Scroll speed",
    "Cursor speed",
    "Stick deadzone",
    "Button symbols",
    "Confirm button",
  ]);
});

const card = (i: number) =>
  `<div class="card"><a href="/v${i}"><img alt="" style="width:100%;height:90px;background:#ccc"></a><h3><a href="/v${i}">Video ${i}</a></h3><a href="/c${i}">Channel ${i}</a> <button>More ${i}</button></div>`;

/** The arrangements that have caused dead ends: a sidebar, uneven cards, far-off and tiny controls. */
const mixed = `<!doctype html><title>Mixed</title><style>body{margin:0;font:15px sans-serif}header{position:sticky;top:0;display:flex;justify-content:space-between;padding:10px;background:#eee}
  #cols{display:grid;grid-template-columns:140px 1fr 200px;gap:20px}nav,aside{position:sticky;top:50px;align-self:start}nav a{display:block;padding:6px}
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.row{display:flex;justify-content:space-between;height:44px}</style>
  <header><a href="/">Home</a><button>Account</button></header><div id="cols"><nav><a href="/a">Alpha</a><a href="/b">Beta</a><a href="/g">Gamma</a></nav>
  <main><div class="row"><span>Wide</span><button>Far right</button></div><div class="row"><button>Left</button></div><div class="row"><span>Again</span><button>Far again</button></div>
  <div class="grid">${Array.from({ length: 8 }, (_, i) => card(i)).join("")}</div><p>Words and <a href="/x">one link</a> or <a href="/y">two links</a> with more words around them to read.</p></main>
  <aside><a href="/r1">Related one</a><p>text</p><a href="/r2">Related two</a></aside></div>`;

test("a busy page: no press is wasted while something is that way", async ({
  openTestPage,
  connectPad,
}) => {
  test.setTimeout(40_000);
  const page = await openTestPage(mixed);
  const pad = await connectPad(page);
  await pad.tap("down");
  const { deadEnds } = await crawl(page, pad, { steps: 6, budget: 14_000 });
  expect(deadEnds).toEqual([]);
});
