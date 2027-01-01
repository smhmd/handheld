import { type Page } from "@playwright/test";

import { expect, test } from "./extension.ts";

const active = (page: Page) => page.evaluate(() => document.activeElement?.id);

const grid = `<!doctype html><title>Grid</title><style>body{margin:0}main{display:grid;grid-template-columns:repeat(3,200px);gap:20px;padding:40px}
a{height:120px;background:#ddd;display:block}</style><main>${Array.from({ length: 30 }, (_, i) => `<a id="c${i}" href="#${i}">Card ${i}</a>`).join("")}</main>`;

test("the first press shows focus, the next ones move it through a grid", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(grid);
  const pad = await connectPad(page);
  expect(await pad.ring()).toBeNull();
  await pad.tap("down");
  await expect.poll(() => active(page)).toBe("c0");
  await pad.tap("right");
  await pad.tap("down");
  expect(await active(page)).toBe("c4");
  await pad.tap("left");
  await pad.tap("up");
  expect(await active(page)).toBe("c0");
  const ring = await pad.ring();
  expect(ring?.width).toBeGreaterThan(200);
});

test("holding a direction keeps moving and keeps focus on screen", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(grid);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.down("down");
  await page.waitForTimeout(2200);
  await pad.up("down");
  await page.waitForTimeout(500);
  const id = await active(page);
  expect(Number(id?.slice(1))).toBeGreaterThanOrEqual(12);
  await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 1 });
});

test("text without links scrolls, and focus resumes on what is visible", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(
    `<!doctype html><title>Article</title><main><a id="top" href="#a">Top</a><p style="height:2600px">Words</p><a id="end" href="#b">End</a></main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("down");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(200);
  expect(await active(page)).toBe("top");
  for (let press = 0; press < 8; press += 1) {
    await pad.tap("down");
    // As fast as people are. Scrolling takes a moment to get there.
    await page.waitForTimeout(80);
  }
  expect(await active(page)).toBe("end");
});

test("covered links are skipped and a modal keeps focus until B closes it", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>Modal</title>
    <main><button id="open" onclick="document.querySelector('#box').hidden=false">Open</button><p><a id="behind" href="#x">Behind</a></p></main>
    <div id="box" hidden style="position:fixed;inset:0;background:#0008"><div role="dialog" aria-modal="true" style="margin:100px;background:#fff;padding:40px">
    <button id="yes">Yes</button> <button id="no">No</button></div></div>
    <script>addEventListener("keydown",(e)=>{if(e.key==="Escape")document.querySelector("#box").hidden=true})</script>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("a");
  await expect.poll(() => active(page)).toBe("yes");
  await pad.tap("right");
  expect(await active(page)).toBe("no");
  await pad.tap("down");
  expect(await active(page)).toBe("no");
  await pad.tap("b");
  await expect(page.locator("#box")).toBeHidden();
  await pad.tap("down");
  await pad.tap("down");
  expect(["open", "behind"]).toContain(await active(page));
});

test("a script-only button inside an open shadow root can be reached and pressed", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>Shadow</title><main><x-card></x-card></main><script>
    customElements.define("x-card", class extends HTMLElement { connectedCallback() {
      this.attachShadow({mode:"open"}).innerHTML = '<div style="cursor:pointer;width:300px;height:80px;background:#ccc">Go</div>';
      this.shadowRoot.firstChild.addEventListener("mousedown", () => { document.title = "Pressed"; });
    }});</script>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("a");
  await expect(page).toHaveTitle("Pressed");
});

test("A opens a link, B goes back to the same link", async ({ openTestPage, connectPad }) => {
  const links = Array.from(
    { length: 6 },
    (_, i) => `<p><a id="l${i}" href="/next">Story ${i}</a></p>`,
  ).join("");
  const page = await openTestPage({
    "/": `<!doctype html><title>List</title><main>${links}</main>`,
    "/next": `<!doctype html><title>Next</title><main><a id="n" href="#">Next</a></main>`,
  });
  const pad = await connectPad(page);
  await pad.tap("down", 4);
  expect(await active(page)).toBe("l3");
  await pad.tap("a");
  await expect(page).toHaveTitle("Next");
  // Focus is already showing: the pad was in use on the page before.
  await expect.poll(() => active(page)).toBe("n");
  await page.waitForTimeout(300);
  await pad.tap("b");
  await expect(page).toHaveTitle("List");
  await expect.poll(() => active(page)).toBe("l3");
});

test("focus enters and leaves a cross-origin iframe", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage({
    "/": `<!doctype html><title>Host</title><main><p><a id="before" href="#">Before</a></p>
      <iframe id="frame" style="width:400px;height:160px"></iframe><p><a id="after" href="#">After</a></p></main>
      <script>frame.src = location.href.replace("127.0.0.1", "localhost") + "inner";</script>`,
    "/inner": `<!doctype html><button id="inside" onclick="document.body.dataset.done='yes'">Inside</button>`,
  });
  const frame = page.frameLocator("#frame");
  await expect(frame.locator("#inside")).toBeVisible();
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("down");
  await expect(frame.locator("#inside")).toBeFocused();
  await pad.tap("a");
  await expect(frame.locator("body")).toHaveAttribute("data-done", "yes");
  await pad.tap("down");
  await expect(page.locator("#after")).toBeFocused();
});

test("menus that open on :hover open for the pad", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(`<!doctype html><title>Hover</title><style>
    .sub{display:none} li:hover .sub{display:block}</style>
    <main><ul><li><a id="item" href="#">Products</a><div class="sub"><a id="sub" href="#s">Laptops</a></div></li></ul></main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await expect(page.locator("#sub")).toBeVisible();
  await pad.tap("down");
  expect(await active(page)).toBe("sub");
});

test("the right stick scrolls and stops with the stick", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(grid);
  const pad = await connectPad(page);
  await pad.sticks({ ry: 1 });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
  await pad.sticks({});
  await page.waitForTimeout(100);
  const at = await page.evaluate(() => scrollY);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBe(at);
});

test("a header that slides away is not above the page, it is out of the way", async ({
  openTestPage,
  connectPad,
}) => {
  const stories = Array.from(
    { length: 12 },
    (_, i) => `<a id="s${i}" href="#${i}" style="display:block;height:200px">Story ${i}</a>`,
  ).join("");
  const page = await openTestPage(`<!doctype html><title>Header</title><style>body{margin:0}
    header{position:sticky;top:0;height:80px;background:#eee}.away{transform:translateY(-100%)}</style>
    <header><a id="menu" href="#m">Menu</a></header><main>${stories}</main>
    <script>addEventListener("scroll", () => document.querySelector("header").classList.toggle("away", scrollY > 100))</script>`);
  const pad = await connectPad(page);
  await pad.tap("down", 7);
  expect(await active(page)).toBe("s6");
  await pad.tap("up", 3);
  expect(await active(page)).toBe("s3");
});

test("when the focused element is hidden, focus moves to what took its place", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>Swap</title><main>
    <button id="follow" onclick="this.hidden=true;following.hidden=false">Follow</button><button id="following" hidden>Following</button></main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("a");
  await expect.poll(() => active(page)).toBe("following");
});

test("a labelled field is one row, so none is skipped however far apart they sit", async ({
  openTestPage,
  connectPad,
}) => {
  const row = (label: string, field: string) =>
    `<label style="display:flex;justify-content:space-between;width:700px;height:50px">${label} ${field}</label>`;
  const page = await openTestPage(`<!doctype html><title>Settings</title><main>
    ${row("Speed", '<input id="speed" type="range" style="margin-right:200px">')}
    ${row("Sounds", '<input id="sounds" type="checkbox">')}
    ${row("Volume", '<input id="volume" type="range" style="margin-right:200px">')}</main>`);
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  expect(await active(page)).toBe("sounds");
  await pad.tap("a");
  await expect(page.locator("#sounds")).toBeChecked();
  await pad.tap("down");
  expect(await active(page)).toBe("volume");
});

test("a card whose thumbnail is covered is still reachable by its title", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>Preview</title><style>a{display:block;width:300px}</style><main>
    <a id="before" href="#b">Before</a><div style="position:relative"><a id="thumb" href="/v" style="height:160px"><img alt=""></a>
    <div style="position:absolute;inset:0;width:300px;height:160px"><div style="height:160px;background:#000"></div></div></div>
    <a id="title" href="/v">A video</a><a id="after" href="#a">After</a></main>`);
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  expect(["thumb", "title"]).toContain(await active(page));
  await pad.tap("down");
  expect(await active(page)).toBe("after");
});

test("the first press sets the column that later presses keep", async ({
  openTestPage,
  connectPad,
}) => {
  const rows = Array.from(
    { length: 4 },
    (_, i) =>
      `<p style="display:flex;gap:6px"><a href="#v${i}" title="Vote" style="width:14px;height:20px"></a><a id="s${i}" href="#${i}">A story with a long title ${i}</a></p>`,
  ).join("");
  const page = await openTestPage(
    `<!doctype html><title>Column</title><a id="home" href="#h" style="display:inline-block;width:200px;height:30px">Front page</a>${rows}`,
  );
  const pad = await connectPad(page);
  await pad.tap("down", 3);
  expect(await active(page)).toBe("s1");
});

test("a hover preview that vanishes under the focus leaves it on what was beneath", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>Ghost</title><style>#card{position:relative;width:300px;height:160px}
    #card a{position:absolute;inset:0;background:#ccc}#ghost{display:none}</style><main>
    <div id="card"><a id="real" href="#r">Video</a><a id="ghost" href="#g">Preview</a></div><p><a id="title" href="#t">Title</a></p></main>
    <script>title.onmouseenter = () => { ghost.style.display = "block"; }; title.onmouseleave = () => { ghost.style.display = "none"; };</script>`);
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  await expect(page.locator("#title")).toBeFocused();
  await expect(page.locator("#ghost")).toBeVisible();
  await pad.tap("up");
  await expect(page.locator("#real")).toBeFocused();
});

test("a frame without an address of its own can be entered too", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>Srcdoc</title><main><p><a id="before" href="#">Before</a></p>
    <iframe id="frame" srcdoc="<button id=inside>In frame</button>" width="400" height="120"></iframe><p style="height:1500px">Text</p></main>`);
  await expect(page.frameLocator("#frame").locator("#inside")).toBeVisible();
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  await expect(page.frameLocator("#frame").locator("#inside")).toBeFocused();
});

test("an opened list keeps focus to itself, even with a sheet over the page", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>List</title><main><button id="open">Pick</button><p><a href="#x">Elsewhere</a></p></main>
    <script>document.querySelector("#open").addEventListener("mousedown", () => { document.body.insertAdjacentHTML("beforeend",
    '<div style="position:fixed;inset:0"></div><div role="listbox" style="position:absolute;top:60px;left:20px;background:#fff"><div role="option" tabindex="-1" id="o1">One</div><div role="option" tabindex="-1" id="o2" onclick="document.title=2">Two</div></div>');
    setTimeout(() => o1.focus()); });</script>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("a");
  await expect(page.locator("#o1")).toBeFocused();
  await page.waitForTimeout(500);
  await pad.tap("down");
  await expect(page.locator("#o2")).toBeFocused();
  await pad.tap("a");
  await expect(page).toHaveTitle("2");
});

test("a control fixed inside something moved is an ordinary row, and rows are never skipped", async ({
  openTestPage,
  connectPad,
}) => {
  const row = (name: string, control: string) =>
    `<div style="display:flex;justify-content:space-between;width:600px;height:50px"><span id="${name}-label">${name}</span>${control}</div>`;
  const slider =
    '<div style="position:relative;width:150px"><div style="position:absolute;left:25%;translate:-50%;width:20px;height:20px"><input id="size" type="range" aria-labelledby="Size-label" style="position:fixed;top:0;left:0;width:100%;height:100%;margin:0;clip-path:inset(50%)"></div></div>';
  const page = await openTestPage(`<!doctype html><title>Rows</title><main>
    ${row("Prompts", '<button id="prompts">On</button>')}${row("Size", slider)}
    ${row("Far", '<button id="far" style="width:20px;height:20px;margin-right:560px"></button>')}${row("Sounds", '<button id="sounds">On</button>')}
    <p style="height:1500px"></p></main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  for (const id of ["size", "far", "sounds"]) {
    await pad.tap("down");
    expect(await active(page)).toBe(id);
  }
});

test("scrolling from a sticky header hands focus off to the middle of the page", async ({
  openTestPage,
  connectPad,
}) => {
  const rows = Array.from(
    { length: 20 },
    (_, i) =>
      `<div class="card" style="height:120px;padding:12px"><a id="item${i}" href="#${i}">Story ${i}</a></div>`,
  ).join("");
  const page = await openTestPage(`<!doctype html><title>Sticky</title><style>
    body { margin: 0; font: 16px sans-serif; }
    header { position: sticky; top: 0; height: 50px; background: #eee; }
  </style><header><a id="brand" href="#top">Brand</a></header><main>${rows}</main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("up");
  expect(await active(page)).toBe("brand");
  await pad.sticks({ ry: 0.9 });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(600);
  await pad.sticks({});
  await expect.poll(() => active(page)).toMatch(/^item\d+$/);
});

test("View steps through headings inside a long article", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(`<!doctype html><title>Article</title><main>
    <h1>Intro</h1><p><a id="a1" href="#1">First link</a></p><div style="height:260px"></div>
    <h2>Section two</h2><p><a id="a2" href="#2">Second link</a></p><div style="height:260px"></div>
    <h2>Section three</h2><p><a id="a3" href="#3">Third link</a></p>
  </main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("a1");
  await pad.tap("view");
  expect(await active(page)).toBe("a2");
  await pad.tap("view");
  expect(await active(page)).toBe("a3");
});

test("visually-hidden skip links do not hijack focus above the header", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>Skip</title><style>
    .sr { position: absolute; top: 0; left: 0; width: 100%; height: 40px; clip-path: inset(50%); }
    .sr:focus { clip-path: none; }
    header { display: flex; gap: 16px; padding: 12px; }
  </style>
  <a id="skip" class="sr" href="#main">Skip to main content</a>
  <header><a id="home" href="#home">Home</a><a id="docs" href="#docs">Docs</a></header>
  <main id="main"><p><a id="first" href="#first">First item</a></p></main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("first");
  await pad.tap("up");
  expect(await active(page)).toBe("home");
  await pad.tap("up");
  // Should not jump onto the visually-hidden skip link.
  expect(await active(page)).toBe("home");
});

test("pressing right past a scrolled card does not yank the page back up to an off-screen header", async ({
  openTestPage,
  connectPad,
}) => {
  const cards = Array.from(
    { length: 10 },
    (_, i) =>
      `<article class="repo" style="display:flex;justify-content:space-between;align-items:center;height:140px;padding:12px"><a id="repo${i}" href="#r${i}">Repo ${i}</a><button id="star${i}">Star</button></article>`,
  ).join("");
  const page = await openTestPage(`<!doctype html><title>Repos</title><style>
    body { margin: 0; font: 15px sans-serif; }
    header { display: flex; justify-content: flex-end; padding: 12px 20px; height: 40px; }
    main { width: 800px; margin: 0 auto; }
  </style><header><a id="signin" href="#in">Sign in</a></header><main>${cards}</main>`);
  const pad = await connectPad(page);
  await pad.tap("down", 6);
  const scrolled = await page.evaluate(() => scrollY);
  expect(scrolled).toBeGreaterThan(200);
  await pad.tap("x");
  await pad.tap("right", 2);
  expect(await active(page)).not.toBe("signin");
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(150);
});

test("a fixed scrollable sidebar with ripple overlays can be entered and scrolled through", async ({
  openTestPage,
  connectPad,
}) => {
  const entries = Array.from(
    { length: 24 },
    (_, i) =>
      `<div class="entry" style="position:relative;height:44px">
        <a id="ch${i}" href="#ch${i}" tabindex="-1" style="display:block;height:44px;position:relative">
          <div role="link" tabindex="0" style="height:44px;line-height:44px">Channel ${i}</div>
          <div class="interaction" style="position:absolute;inset:0"><div class="ripple" style="position:absolute;inset:0"></div></div>
        </a>
      </div>`,
  ).join("");
  const videos = Array.from(
    { length: 9 },
    (_, i) =>
      `<div class="card" style="height:220px;background:#eee"><a id="vid${i}" href="#v${i}" style="display:block;height:180px">Video ${i}</a></div>`,
  ).join("");
  const page = await openTestPage(`<!doctype html><title>Tube</title><style>
    body { margin: 0; font: 15px sans-serif; }
    #guide { position: fixed; left: 0; top: 0; width: 220px; height: 100vh; overflow-y: auto; background: #fafafa; }
    main { margin-left: 240px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; padding: 16px; }
  </style><aside id="guide">${entries}</aside><main>${videos}</main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("vid0");
  await pad.tap("left");
  expect(await active(page)).toMatch(/^ch\d+$/);
  // Keep pressing down inside the fixed sidebar: it must scroll the sidebar, not eject to main.
  for (let i = 0; i < 18; i += 1) {
    await pad.tap("down");
  }
  expect(await active(page)).toMatch(/^ch\d+$/);
  expect(
    await page.evaluate(() => document.querySelector("#guide")?.scrollTop ?? 0),
  ).toBeGreaterThan(100);
});

test("turning back retraces several moves, though the layout alone would lead elsewhere", async ({
  openTestPage,
  connectPad,
}) => {
  const box = (id: string, left: number, top: number, width: number) =>
    `<a id="${id}" href="#${id}" style="position:absolute;left:${left}px;top:${top}px;width:${width}px;height:60px;background:#ccc">${id}</a>`;
  const page = await openTestPage(`<!doctype html><title>Back</title><main>
    ${box("a", 40, 20, 200)}${box("b", 300, 20, 200)}${box("wide", 40, 120, 460)}
    ${box("c", 40, 220, 100)}${box("d", 160, 220, 340)}</main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  const seen: (string | undefined)[] = [];
  for (const dir of ["right", "down", "down", "left", "right", "up", "up", "left"] as const) {
    await pad.tap(dir);
    seen.push(await active(page));
  }
  expect(seen).toEqual(["b", "wide", "d", "c", "d", "wide", "b", "a"]);
});

test("a picture in a link is scrolled into view whole, and down goes on from it", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>Pictures</title><style>body{margin:0}</style>
    <button id="first" style="display:block;height:500px;width:300px">First</button>
    <div style="position:relative;height:400px"><a id="picture" href="#p"><img alt="Lighthouse" style="position:absolute;top:0;left:0;width:600px;height:400px"></a></div>
    <button id="next" style="display:block;height:300px;width:300px">Next</button><div style="height:2000px"></div>`);
  const pad = await connectPad(page);
  await pad.tap("down", 2);
  expect(await active(page)).toBe("picture");
  await expect
    .poll(() => page.locator("img").evaluate((image) => image.getBoundingClientRect().bottom))
    .toBeLessThan(720);
  await pad.tap("down");
  expect(await active(page)).toBe("next");
});

/** A web app with a rail of icons, one of which opens a panel over the page, to its left. */
const rail = (panelStyle: string, wrapper: string): string => {
  const icon = (i: number) =>
    `<button id="icon${i}" aria-label="Icon ${i}" style="position:absolute;left:724px;top:${98 + i * 60}px;width:60px;height:60px" ${i === 4 ? 'onclick="panel.hidden = !panel.hidden"' : ""}></button>`;
  const row = (i: number) =>
    `<a id="row${i}" href="#row${i}" style="display:block;height:60px;width:690px;margin-bottom:8px">Row ${i} of the page behind it</a>`;
  return `<!doctype html><title>App</title><style>body{margin:0;height:100vh;overflow:hidden}#panel[hidden]{display:none}</style>
    <main>${Array.from({ length: 9 }, (_, i) => row(i)).join("")}</main>${Array.from({ length: 8 }, (_, i) => icon(i)).join("")}
    <div style="${wrapper}"><div id="panel" hidden style="${panelStyle};background:#fff;border-radius:12px;box-shadow:0 4px 20px #0004">
    <button id="close" aria-label="Close" onclick="panel.hidden = true" style="position:absolute;left:624px;top:24px;width:32px;height:32px">x</button>
    <a id="setup" href="#setup" style="position:absolute;left:172px;top:267px;width:336px;height:28px">Do something</a></div></div>`;
};

for (const [name, panelStyle, wrapper] of [
  ["placed over the page", "position:absolute;left:14px;top:20px;width:681px;height:668px", ""],
  [
    "fixed inside something moved",
    "position:fixed;left:14px;top:20px;width:681px;height:668px",
    "position:absolute;left:0;top:0;width:1px;height:1px;transform:translate(0)",
  ],
  ["fixed to the screen", "position:fixed;left:14px;top:20px;width:681px;height:668px", ""],
] as const) {
  test(`a panel beside what opened it is one press away, though nothing in it is level: ${name}`, async ({
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage(rail(panelStyle, wrapper));
    const pad = await connectPad(page);
    await pad.tap("down");
    await pad.tap("right");
    for (let press = 0; press < 8 && (await active(page)) !== "icon4"; press += 1) {
      await pad.tap("down");
    }
    expect(await active(page)).toBe("icon4");
    await pad.tap("a");
    await expect(page.locator("#panel")).toBeVisible();
    await page.waitForTimeout(500);
    // Opening it does not move focus.
    expect(await active(page)).toBe("icon4");
    await pad.tap("left");
    expect(await active(page)).toBe("setup");
    await pad.tap("right");
    expect(await active(page)).toBe("icon4");
    await pad.tap("left");
    // What it hides is not there to go to.
    await pad.tap("down");
    expect(await active(page)).not.toMatch(/^row/);
    await pad.tap("up");
    expect(await active(page)).toBe("setup");
    await pad.tap("up");
    expect(await active(page)).toBe("close");
    await pad.tap("b");
    await expect(page.locator("#panel")).toBeHidden();
  });
}

test("a stick held between two directions goes to the next row and one over, and back", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(grid);
  const pad = await connectPad(page);
  await pad.tap("down");
  expect(await active(page)).toBe("c0");
  await pad.tilt(0.68, 0.73);
  expect(await active(page)).toBe("c4");
  await pad.tilt(-0.73, -0.68);
  expect(await active(page)).toBe("c0");
  // Nobody pushes a stick exactly straight.
  await pad.tilt(0.25, 0.95);
  expect(await active(page)).toBe("c3");
  // Having gone aside, straight on is straight on from there.
  await pad.tilt(0.68, 0.73);
  await pad.tap("down");
  expect(await active(page)).toBe("c10");
  await pad.tilt(-0.68, 0.73);
  expect(await active(page)).toBe("c12");
  // Straight up after that is only that.
  await pad.tilt(0, -1);
  expect(await active(page)).toBe("c9");
  // Held, it goes on corner by corner.
  await pad.tilt(0, -1);
  await pad.sticks({ lx: 0.7, ly: 0.7 });
  await expect.poll(() => active(page)).toBe("c10");
  await expect.poll(() => active(page)).toBe("c14");
  await pad.sticks({});
});

test("a page that is all in one placed box does not turn into a panel by scrolling", async ({
  openTestPage,
  connectPad,
}) => {
  const link = (id: string, left: number, top: number) =>
    `<a id="${id}" href="#${id}" style="position:absolute;left:${left}px;top:${top}px;width:200px;height:60px;background:#ddd">${id}</a>`;
  const page =
    await openTestPage(`<!doctype html><title>App</title><style>body{margin:0;height:3000px}</style>
    <div style="position:absolute;left:0;top:0;width:100vw;height:100vh;background:#fff">
    ${Array.from({ length: 20 }, (_, i) => link(`post${i}`, 100, i * 80)).join("")}</div>
    <div style="position:fixed;left:700px;top:0;width:220px">${link("topic", 0, 330)}</div>`);
  await page.evaluate(() => scrollTo(0, 300));
  const pad = await connectPad(page);
  await pad.tap("down");
  for (
    let press = 0;
    press < 8 &&
    (await page.evaluate(() => document.activeElement?.getBoundingClientRect().top ?? 0)) < 300;
    press += 1
  ) {
    await pad.tap("down");
  }
  await pad.tap("right");
  expect(await active(page)).toBe("topic");
});

test("a stick between two directions never goes against either, when that corner is empty", async ({
  openTestPage,
  connectPad,
}) => {
  const row = (i: number) =>
    `<a id="row${i}" href="#${i}" style="display:block;margin:0 0 8px 200px;width:700px;height:60px;background:#ddd">Row ${i}</a>`;
  const page = await openTestPage(`<!doctype html><title>Corner</title><style>body{margin:0}</style>
    <div style="position:fixed;left:0;top:0"><a id="tab" href="#tab" style="display:block;width:120px;height:40px">Tab</a></div>
    <main style="padding-top:60px">${Array.from({ length: 30 }, (_, i) => row(i)).join("")}</main>`);
  const pad = await connectPad(page);
  await pad.tap("down", 3);
  expect(await active(page)).toBe("row2");
  // More left than down, and the only thing to the left is above.
  await pad.tilt(-0.85, 0.52);
  expect(await active(page)).toBe("row3");
  await pad.tilt(0.52, -0.85);
  expect(await active(page)).toBe("row2");
});

test("a stick between two directions does not go down to what is far on the other side", async ({
  openTestPage,
  connectPad,
}) => {
  const link = (id: string, left: number, top: number) =>
    `<a id="${id}" href="#${id}" style="position:absolute;left:${left}px;top:${top}px;width:100px;height:30px;background:#ddd">${id}</a>`;
  const page = await openTestPage(
    `<!doctype html><title>Footer</title><main>${link("help", 100, 40)}${link("terms", 900, 40)}${link("status", 100, 90)}</main>`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("right");
  expect(await active(page)).toBe("terms");
  await pad.tilt(0.7, 0.7);
  expect(await active(page)).toBe("terms");
  await pad.tap("down");
  expect(await active(page)).toBe("status");
});
