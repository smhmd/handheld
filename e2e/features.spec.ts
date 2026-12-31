import { type Page } from "@playwright/test";

import { CARRY_OVER_MS } from "../src/pad/reader.ts";
import { expect, test } from "./extension.ts";
import { type FakePad } from "./pad.ts";

const active = (page: Page) => page.evaluate(() => document.activeElement?.id);
/** Through the menu, wherever in it the entry is. */
async function openControls(pad: FakePad): Promise<void> {
  await pad.tap("menu");
  await expect.poll(() => pad.menuFocus()).not.toBe("");
  for (let press = 0; press < 8 && (await pad.menuFocus()) !== "Controls"; press += 1) {
    await pad.tap("down");
  }
  await pad.tap("a");
  await expect.poll(() => pad.hud()).toContain("Hold");
}

const links = `<main><p><a id="one" href="#1">One</a></p><p><a id="two" href="#2">Two</a></p></main>`;

test.describe("typing", () => {
  const form = `<!doctype html><title>Form</title><main><form onsubmit="event.preventDefault();document.title='Sent '+q.value">
    <input id="q" aria-label="Name"></form><textarea id="long"></textarea></main>`;

  test("the keyboard types, deletes and submits", async ({ openTestPage, connectPad }) => {
    const page = await openTestPage(form);
    const pad = await connectPad(page);
    await pad.tap("down");
    await pad.tap("a");
    await expect.poll(() => pad.keyboardIsOpen()).toBe(true);
    // The keyboard starts on G. Then H, a space, H again, and one H deleted.
    await pad.tap("a");
    await pad.tap("right");
    await pad.tap("a");
    await pad.tap("y");
    await pad.tap("a", 2);
    await pad.tap("x");
    await expect(page.locator("#q")).toHaveValue("gh h");
    await pad.tap("menu");
    await expect(page).toHaveTitle("Sent gh h");
    // The same press must not go on to open the quick menu.
    await page.waitForTimeout(200);
    expect(await pad.menuFocus()).toBe("");
    await expect.poll(() => pad.keyboardIsOpen()).toBe(false);
  });

  test("shift and the caret work, bumpers stay the browser's, and B keeps the text", async ({
    context,
    frontTab,
    openTestPage,
    connectPad,
  }) => {
    const other = await context.newPage();
    await other.goto("about:blank");
    const page = await openTestPage(form);
    const pad = await connectPad(page);
    await pad.tap("down");
    await pad.tap("a");
    await pad.tap("a");
    await pad.sticks({ rx: -1 });
    await pad.sticks({});
    await pad.trigger("lt", 1);
    await pad.tap("a");
    await pad.trigger("lt", 0);
    await expect(page.locator("#q")).toHaveValue("Gg");
    // Held, the caret goes on to the start.
    await pad.tap("a", 3);
    await pad.sticks({ rx: -1 });
    await page.waitForTimeout(1000);
    await pad.sticks({});
    await pad.tap("y");
    await expect(page.locator("#q")).toHaveValue(" Ggggg");
    await pad.tap("lb");
    await expect.poll(frontTab).not.toBe("Form");
    await page.bringToFront();
    expect(await pad.keyboardIsOpen()).toBe(true);
    await pad.tap("x");
    await expect(page.locator("#q")).toHaveValue("Ggggg");
    await pad.tap("b");
    await expect.poll(() => pad.keyboardIsOpen()).toBe(false);
    await expect(page.locator("#q")).toHaveValue("Ggggg");
  });

  test("a real keyboard takes over without losing a key", async ({ openTestPage, connectPad }) => {
    const page = await openTestPage(form);
    const pad = await connectPad(page);
    await pad.tap("down");
    await pad.tap("a");
    await expect.poll(() => pad.keyboardIsOpen()).toBe(true);
    await page.keyboard.type("hello");
    await expect(page.locator("#q")).toHaveValue("hello");
    await expect.poll(() => pad.hud()).toBe("");
  });
});

test.describe("sharing the page", () => {
  test("the press that reveals the pad only shows where focus is", async ({
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage(
      `<!doctype html><title>0</title><button onclick="document.title = Number(document.title) + 1">Go</button>`,
    );
    // Long after the page appeared, when a held button no longer counts as left over from the last.
    await page.waitForTimeout(CARRY_OVER_MS * 2);
    const pad = await connectPad(page, ["a"]);
    await expect.poll(() => pad.ring()).not.toBeNull();
    await pad.up("a");
    await pad.tap("a");
    // Once for the second press, and not at all for the first.
    await expect(page).toHaveTitle("1");
  });

  test("the mouse hides everything and the pad brings it back", async ({
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage(`<!doctype html><title>Links</title>${links}`);
    const pad = await connectPad(page);
    await pad.tap("down");
    await pad.tap("down");
    expect(await pad.ring()).not.toBeNull();
    await page.mouse.move(300, 300);
    await page.mouse.move(340, 330);
    await expect.poll(() => pad.ring()).toBeNull();
    await expect.poll(() => pad.hud()).toBe("");
    await pad.tap("down");
    expect(await pad.ring()).not.toBeNull();
    expect(await active(page)).toBe("two");
  });

  test("the mouse pointer is hidden while the pad is in use, and what it rests on is still found", async ({
    openTestPage,
    connectPad,
  }) => {
    const button = (id: string) =>
      `<div id="${id}" style="cursor:pointer;width:200px;height:60px;margin:20px" onmouseenter="document.title='${id}'"><b>${id}</b></div>`;
    const page = await openTestPage(
      `<!doctype html><title>Page</title><button style="height:60px">First</button>${button("one")}${button("two")}`,
    );
    const pointer = (selector: string) =>
      page.locator(selector).evaluate((element) => getComputedStyle(element).cursor);
    await page.mouse.move(60, 120);
    const pad = await connectPad(page);
    await pad.tap("down");
    expect(await pointer("#one b")).toBe("none");
    for (const title of ["one", "two"]) {
      await pad.tap("down");
      await expect(page).toHaveTitle(title);
    }
    await page.mouse.move(70, 130);
    await page.mouse.move(80, 125);
    await expect.poll(() => pointer("#one b")).toBe("pointer");
  });

  test("a page that polls the pad gets it, until the chord takes it back and masks it", async ({
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage(`<!doctype html><title>Game</title>${links}<script>
      window.reads = 0; document.body.prepend(Object.assign(document.createElement("canvas"), { style: "position:fixed;inset:0;width:100vw;height:100vh;z-index:-1" }));
      (function loop() { window.pads = navigator.getGamepads(); window.reads++; try { Gamepad.prototype.buttons; } catch {} requestAnimationFrame(loop); })();</script>`);
    const pad = await connectPad(page);
    await expect.poll(() => page.evaluate("reads")).toBeGreaterThan(60);
    await pad.tap("down", 2);
    expect(await pad.ring()).toBeNull();
    await pad.tap("a");
    await expect.poll(() => pad.hud()).toContain("Looks like a game, so Handheld is off");
    await pad.down("view", "menu");
    await page.waitForTimeout(900);
    await pad.up("view", "menu");
    await expect.poll(() => pad.ring()).not.toBeNull();
    // The masked page sees four empty slots.
    expect(await page.evaluate("pads.length === 4 && pads.every((pad) => pad === null)")).toBe(
      true,
    );
    await pad.tap("down");
    expect(await active(page)).toBe("two");
    // Turned off by hand, it no longer blames the page.
    await pad.down("view", "menu");
    await page.waitForTimeout(900);
    await pad.up("view", "menu");
    await expect
      .poll(() => pad.hud())
      .toMatch(/Handheld is off on this site.\s*Hold\s*\+\s*to turn/);
  });

  test("a page that polls the pad for nothing is not a game", async ({
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage(`<!doctype html><title>Board</title>${links}
      <canvas style="position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none"></canvas><script>
      window.reads = 0;
      (function loop() { navigator.getGamepads(); window.reads++; try { Gamepad.prototype.buttons; } catch {} requestAnimationFrame(loop); })();</script>`);
    const pad = await connectPad(page);
    // Browsers draw half as often to save a battery.
    await expect.poll(() => page.evaluate("reads"), { timeout: 8000 }).toBeGreaterThan(120);
    await pad.tap("down", 2);
    expect(await active(page)).toBe("two");
  });

  test("reading the pad once or twice is not a game", async ({ openTestPage, connectPad }) => {
    const page = await openTestPage(
      `<!doctype html><title>Tracker</title>${links}<script>navigator.getGamepads(); navigator.getGamepads();</script>`,
    );
    const pad = await connectPad(page);
    await pad.tap("down");
    expect(await pad.ring()).not.toBeNull();
  });
});

test("a page's <select> gets a list the pad can use", async ({
  context,
  frontTab,
  openTestPage,
  connectPad,
}) => {
  const other = await context.newPage();
  await other.goto("about:blank");
  const page = await openTestPage(`<!doctype html><title>Select</title><main>
    <select id="size" aria-label="Size" onchange="document.title=this.value"><option>Small</option><option>Medium</option><option>Large</option></select></main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("a");
  await expect.poll(() => pad.hud()).toContain("Medium");
  // Whatever is open, the bumpers go to another tab, and it is still open on coming back.
  await pad.tap("rb");
  await expect.poll(frontTab).not.toBe("Select");
  await page.bringToFront();
  await expect.poll(() => pad.menuFocus()).toBe("Small");
  await pad.tap("down", 2);
  await pad.tap("a");
  await expect(page).toHaveTitle("Large");
});

test("the menu loops, and a click outside closes it", async ({ openTestPage, connectPad }) => {
  const page = await openTestPage(`<!doctype html><title>Menu</title>${links}`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("menu");
  await expect.poll(() => pad.menuFocus()).toBe("Reload page");
  await expect
    .poll(() =>
      pad.evaluate<boolean>(`(() => {
        for (const host of document.querySelectorAll("handheld-ui")) {
          const root = chrome.dom.openOrClosedShadowRoot(host);
          const pos = root.querySelector(".menu-pos");
          const menu = root.querySelector(".menu");
          if (pos && menu) {
            const ps = getComputedStyle(pos);
            const ms = getComputedStyle(menu);
            const r = menu.getBoundingClientRect();
            return ps.opacity === "1" && ps.visibility === "visible" && Number(ms.opacity) > 0.9 && r.width > 100 && r.height > 50;
          }
        }
        return false;
      })()`),
    )
    .toBe(true);
  await pad.tap("up");
  expect(await pad.menuFocus()).toBe("Settings");
  await pad.tap("down");
  expect(await pad.menuFocus()).toBe("Reload page");
  // A real keyboard works it too.
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => pad.menuFocus()).toBe("Zoom");
  await expect.poll(() => pad.hud()).toContain("100%");
  expect(await pad.hud()).not.toContain("null");
  await pad.tap("right");
  await expect.poll(() => pad.hud()).toContain("110%");
  await pad.tap("left");
  await expect.poll(() => pad.hud()).toContain("100%");
  await page.mouse.click(60, 300);
  await expect.poll(() => pad.menuFocus()).toBe("");
  // And the page was not clicked through it.
  expect(page.url()).not.toContain("#");
});

test("Controls lists what every button does here, and choosing a line does it", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>Menu</title>${links}`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await openControls(pad);
  const list = await pad.hud();
  for (const text of [
    "On this page",
    "Open",
    "Close tab",
    "Reopen closed tab",
    "Cursor",
    "Scroll",
  ]) {
    expect(list).toContain(text);
  }
  // Only what is pressed together has a + between its symbols.
  expect(list.split("+")).toHaveLength(2);
  expect(list.split("+")[1]).toMatch(/^\s*Turn Handheld off here/);
  expect(await pad.menuFocus()).toBe("Open");
  // Something held, without holding it. A has no hold, so beside it is the nearest one below.
  await pad.tap("right");
  expect(await pad.menuFocus()).toBe("Close tab");
  await pad.tap("down", 2);
  expect(await pad.menuFocus()).toBe("Tabs and bookmarks");
  await pad.tap("a");
  await expect.poll(() => pad.launcherText()).toBe("");
  await pad.tap("b");

  // It is about where the user is, and fits the screen however large it is set.
  await pad.evaluate(`chrome.storage.local.set({ settings: { hudScale: 1.6 } })`);
  await pad.tap("r3");
  await openControls(pad);
  expect(await pad.hud()).toContain("Right click");
  const fits = await pad.evaluate(`[...document.querySelectorAll("handheld-ui")]
    .map((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".controls")).filter(Boolean)
    .every((list) => list.scrollHeight <= list.clientHeight && list.scrollWidth <= list.clientWidth)`);
  expect(fits).toBe(true);
  await pad.tap("b");
  await expect.poll(() => pad.menuFocus()).toBe("");
});

test("Settings in the menu opens the options page", async ({
  context,
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>Menu</title>${links}`);
  const pad = await connectPad(page);
  await pad.tap("menu");
  await expect.poll(() => pad.menuFocus()).toBe("Reload page");
  await pad.tap("up");
  await expect.poll(() => pad.menuFocus()).toBe("Settings");
  const opened = context.waitForEvent("page");
  await pad.tap("a");
  const settings = await opened;
  await expect(settings).toHaveURL(/options\.html$/);
});

test("Forward is in the menu only when there is a page to go to, on another site too", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>First</title>
    <main><a href="http://other.test/">Away</a></main>`);
  await page.route("http://other.test/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Second</title><main><a href='#x'>Here</a></main>",
    }),
  );
  let pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("menu");
  await expect.poll(() => pad.menuFocus()).toBe("Reload page");
  await expect
    .poll(() =>
      pad.evaluate<boolean>(`(() => {
        for (const host of document.querySelectorAll("handheld-ui")) {
          const root = chrome.dom.openOrClosedShadowRoot(host);
          const pos = root.querySelector(".menu-pos");
          const menu = root.querySelector(".menu");
          if (pos && menu) {
            const ps = getComputedStyle(pos);
            const ms = getComputedStyle(menu);
            const r = menu.getBoundingClientRect();
            return ps.opacity === "1" && ps.visibility === "visible" && Number(ms.opacity) > 0.9 && r.width > 100 && r.height > 50;
          }
        }
        return false;
      })()`),
    )
    .toBe(true);
  await pad.tap("b");
  await pad.tap("a");
  await expect(page).toHaveTitle("Second");
  pad = await connectPad(page);
  await expect.poll(() => pad.ring()).not.toBeNull();
  await page.waitForTimeout(400);
  await pad.tap("b");
  await expect(page).toHaveTitle("First");
  pad = await connectPad(page);
  await expect.poll(() => pad.ring()).not.toBeNull();
  await page.waitForTimeout(400);
  await pad.tap("menu");
  await expect.poll(() => pad.menuFocus()).toBe("Forward");
  await pad.tap("a");
  await expect(page).toHaveTitle("Second");
});

test("the menu stays where it appears, on a scrolled page too", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(
    `<!doctype html><title>Long</title><body style="height:5000px">${links}`,
  );
  const pad = await connectPad(page);
  await pad.tap("down");
  await page.evaluate(() => scrollTo(0, 1500));
  await page.waitForTimeout(200);
  const places = pad.evaluate<string[]>(`new Promise((done) => {
    const seen = new Set();
    const end = performance.now() + 1200;
    const look = () => {
      for (const host of document.querySelectorAll("handheld-ui")) {
        const menu = chrome.dom.openOrClosedShadowRoot(host).querySelector(".menu");
        const { x, y, width, height } = menu?.getBoundingClientRect() ?? {};
        if (menu) seen.add([x, y, width, height].map(Math.round).join());
      }
      performance.now() < end ? requestAnimationFrame(look) : done([...seen]);
    };
    look();
  })`);
  await pad.tap("menu");
  expect(await places).toHaveLength(1);
});

test("the cursor clicks what focus cannot reach, and drags", async ({
  openTestPage,
  connectPad,
}) => {
  const page = await openTestPage(`<!doctype html><title>Canvas</title><style>body{margin:0}</style>
    <canvas width="1200" height="700"></canvas><script>
    const c = document.querySelector("canvas"); window.log = [];
    for (const t of ["pointerdown","pointerup","click"]) c.addEventListener(t, (e) => log.push(t));
    c.addEventListener("pointerdown", (e) => { window.at = { x: e.clientX, y: e.clientY }; });
    c.addEventListener("pointermove", (e) => e.buttons && log.push("drag"));</script>`);
  const pad = await connectPad(page);
  await pad.tap("r3");
  await pad.down("a");
  // It stays drawn where the page is told it is.
  const drawn = await pad.cursor();
  const told = await page.evaluate<{ x: number; y: number }>("at");
  expect(Math.hypot(drawn.x - told.x, drawn.y - told.y)).toBeLessThan(1);
  await pad.sticks({ lx: 1 });
  await page.waitForTimeout(250);
  await pad.sticks({});
  await pad.up("a");
  await expect.poll(() => page.evaluate("log.at(-1)")).toBe("click");
  const log = await page.evaluate<string[]>("log");
  expect(log[0]).toBe("pointerdown");
  expect(log.filter((entry) => entry === "drag").length).toBeGreaterThan(1);
  await pad.tap("b");
  await expect.poll(() => pad.hud()).not.toContain("Right click");
});

test("the D-pad takes the cursor along to what it focuses", async ({
  openTestPage,
  connectPad,
}) => {
  const page =
    await openTestPage(`<!doctype html><title>Both</title><style>a{position:absolute;width:120px;height:40px;background:#ddd}</style><main>
    <a id="one" href="#1" style="left:100px;top:80px">One</a><a id="two" href="#2" style="left:500px;top:80px">Two</a>
    <a id="three" href="#3" style="left:500px;top:400px">Three</a></main>`);
  const pad = await connectPad(page);
  await pad.tap("down");
  await pad.tap("r3");
  // It starts where focus was, not in the middle of the screen.
  expect(await pad.cursor()).toEqual({ x: 160, y: 100 });
  await pad.tap("right");
  await expect.poll(async () => Math.round((await pad.cursor()).x)).toBe(560);
  // Moved away by stick, the D-pad carries on from wherever the cursor is.
  await pad.sticks({ ly: 1 });
  await expect.poll(async () => (await pad.cursor()).y).toBeGreaterThan(360);
  await pad.sticks({});
  expect(await pad.ring()).toBeNull();
  await pad.tap("up");
  expect(await active(page)).toBe("two");
  await expect.poll(async () => Math.round((await pad.cursor()).y)).toBe(100);
  await pad.tap("r3");
  expect(await pad.ring()).not.toBeNull();
});

test.describe("tabs and going places", () => {
  test("holding X opens a background tab, the bumpers switch to it, B closes it again", async ({
    context,
    frontTab,
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage({
      "/": `<!doctype html><title>First</title><main><a id="go" href="/second">Second</a></main>`,
      "/second": `<!doctype html><title>Second</title><main><a href="#">x</a></main>`,
    });
    const pad = await connectPad(page);
    await pad.tap("down");
    const opened = context.waitForEvent("page");
    await pad.hold("x");
    const second = await opened;
    await expect(second).toHaveTitle("Second");
    await pad.tap("rb");
    await expect.poll(frontTab).toBe("Second");
    const secondPad = await connectPad(second);
    const closed = second.waitForEvent("close");
    await secondPad.tap("b");
    await closed;
    await expect.poll(frontTab).toBe("First");
  });

  test("one press moves one tab, though every open page sees the same controller", async ({
    context,
    frontTab,
    openTestPage,
    connectPad,
  }) => {
    const first = await openTestPage(`<!doctype html><title>Tab 0</title><a href="#">x</a>`);
    const pages = [first];
    for (let index = 1; index < 6; index += 1) {
      const page = await context.newPage();
      await page.goto(first.url());
      await page.evaluate((name) => {
        document.title = name;
      }, `Tab ${index}`);
      pages.push(page);
    }
    await first.bringToFront();
    // Under Playwright every tab counts as visible, as two do in Chrome's split view.
    const pads = await Promise.all(pages.map((page) => connectPad(page)));
    const press = async (): Promise<void> => {
      await Promise.all(pads.map((pad) => pad.down("rb")));
      await Promise.all(pads.map((pad) => pad.up("rb")));
    };
    for (const title of ["Tab 1", "Tab 2", "Tab 3"]) {
      await press();
      await first.waitForTimeout(150);
      expect(await frontTab()).toBe(title);
    }
  });

  test("holding B goes on from tab to tab with a ring for each, and letting go stops it", async ({
    context,
    frontTab,
    openTestPage,
    connectPad,
  }) => {
    test.setTimeout(30_000);
    const first = await openTestPage(`<!doctype html><title>Tab 0</title><a href="#">x</a>`);
    const pages = [first];
    for (const name of ["Tab 1", "Tab 2"]) {
      const page = await context.newPage();
      await page.goto(first.url());
      await page.evaluate((title) => {
        document.title = title;
      }, name);
      pages.push(page);
    }
    const [zero, one, two] = pages;
    const pad = await connectPad(two ?? first);
    await pad.tap("down");
    // The same controller, seen by the tab that comes next.
    const closed = two?.waitForEvent("close");
    await pad.down("b");
    await closed;
    await expect.poll(frontTab).toBe("Tab 1");
    const next = await connectPad(one ?? first, ["b"]);
    await next.evaluate(`document.dispatchEvent(new Event("visibilitychange"))`);
    await expect.poll(() => next.holdShown()).toContain("Close tab");
    await next.up("b");
    await first.waitForTimeout(1500);
    expect(one?.isClosed()).toBe(false);
    expect(zero?.isClosed()).toBe(false);
  });

  test("the cursor stays on in the next tab, until it is turned off", async ({
    context,
    openTestPage,
    connectPad,
  }) => {
    const first = await openTestPage(`<!doctype html><title>One</title><a href="#">x</a>`);
    const second = await context.newPage();
    await second.goto(first.url());
    const pad = await connectPad(first);
    const other = await connectPad(second);
    const shows = (on: FakePad): Promise<boolean> =>
      on.evaluate(`[...document.querySelectorAll("handheld-ui")]
        .some((host) => chrome.dom.openOrClosedShadowRoot(host).querySelector(".cursor.on"))`);
    // Playwright's tabs never hide, so they have to be told that they show. No person is there within
    // milliseconds of the last press, and what is pressed right after counts as left over from it.
    const arrive = async (on: FakePad): Promise<void> => {
      await first.waitForTimeout(150);
      await on.evaluate(`document.dispatchEvent(new Event("visibilitychange"))`);
      await first.waitForTimeout(400);
    };
    await first.bringToFront();
    await pad.tap("down");
    await pad.tap("r3");
    await expect.poll(() => shows(pad)).toBe(true);
    await arrive(other);
    await expect.poll(() => shows(other)).toBe(true);
    await other.tap("r3");
    await arrive(pad);
    await expect.poll(() => shows(pad)).toBe(false);
  });

  test("Y searches the site itself, and results get focus", async ({
    openTestPage,
    connectPad,
  }) => {
    const page =
      await openTestPage(`<!doctype html><title>Shop</title><header><form onsubmit="event.preventDefault();history.pushState(null,'','?q='+q.value);list.innerHTML='<h3><a id=hit href=/1>Result</a></h3>'">
      <input id="q" type="search" aria-label="Search"></form></header><main id="list"><p>Welcome</p></main>`);
    const pad = await connectPad(page);
    // The press that wakes the pad only shows where focus is.
    await pad.tap("y");
    await expect.poll(() => pad.ring()).not.toBeNull();
    expect(await pad.keyboardIsOpen()).toBe(false);
    await pad.tap("y");
    await expect(page.locator("#q")).toBeFocused();
    await expect.poll(() => pad.keyboardIsOpen()).toBe(true);
    await pad.tap("a");
    await pad.tap("menu");
    await expect.poll(() => active(page)).toBe("hit");
  });

  test("holding shows what is coming, and letting go early is still a tap", async ({
    context,
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage({
      "/": `<!doctype html><title>One</title><a href="/two">x</a>`,
      "/two": `<!doctype html><title>Two</title>${links}`,
    });
    const pad = await connectPad(page);
    await pad.tap("down");
    await pad.tap("a");
    await expect(page).toHaveTitle("Two");
    await page.waitForTimeout(400);
    // After the mouse was used, B shows where focus is before it does anything.
    await page.mouse.move(300, 300);
    await page.mouse.move(340, 330);
    await expect.poll(() => pad.hud()).toBe("");
    await pad.tap("b");
    await expect.poll(() => pad.ring()).not.toBeNull();
    await page.waitForTimeout(300);
    await expect(page).toHaveTitle("Two");
    await pad.down("b");
    await expect.poll(() => pad.holdShown()).toContain("Close tab");
    await pad.up("b");
    await expect(page).toHaveTitle("One");
    expect(context.pages()).toContain(page);
    const closed = page.waitForEvent("close");
    await page.waitForTimeout(400);
    await pad.hold("b").catch(() => null);
    await closed;
  });

  test("the launcher finds open tabs and goes to typed addresses", async ({
    context,
    openTestPage,
    connectPad,
  }) => {
    const other = await context.newPage();
    const page = await openTestPage({
      "/": `<!doctype html><title>Here</title>${links}`,
      "/g": `<!doctype html><title>Arrived</title>`,
    });
    await other.goto(`${page.url()}g`);
    await page.bringToFront();
    const pad = await connectPad(page);
    await pad.hold("y");
    await expect.poll(() => pad.hud()).toContain("Tabs");
    expect(await pad.hud()).toContain("Arrived");
    // A real keyboard works in the launcher too, and the page never sees the keys.
    await page.evaluate(
      "window.keys = 0; addEventListener('keydown', () => { window.keys++; }, true)",
    );
    await page.keyboard.type(`${new URL(page.url()).host}/g`);
    await expect.poll(() => pad.hud()).not.toContain("Most visited");
    await expect.poll(() => pad.hud()).not.toContain("Tabs");
    expect(await page.evaluate("keys")).toBe(0);
    await page.keyboard.press("Enter");
    await expect(page).toHaveTitle("Arrived");
  });

  test("the launcher switches straight to Bookmarks with Left/Right", async ({
    context,
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage({
      "/": `<!doctype html><title>Home</title>${links}`,
      "/saved": `<!doctype html><title>Saved Bookmark</title>`,
    });
    const savedUrl = `${page.url()}saved`;
    const [worker] = context.serviceWorkers();
    await worker?.evaluate(
      (url) => chrome.bookmarks.create({ title: "Saved Bookmark", url }),
      savedUrl,
    );
    const pad = await connectPad(page);
    await pad.hold("y");
    await expect.poll(() => pad.hud()).toContain("Tabs");
    await expect.poll(() => pad.hud()).toContain("Bookmarks");
    // Tabs is active first; Bookmarks is one press of Right away.
    expect(await pad.hud()).not.toContain("Saved Bookmark");
    await pad.tap("right");
    await expect.poll(() => pad.hud()).toContain("Saved Bookmark");
    await pad.tap("down");
    await pad.tap("a");
    await expect(page).toHaveTitle("Saved Bookmark");
  });

  test("an address can be typed with the pad alone", async ({ openTestPage, connectPad }) => {
    const page = await openTestPage(`<!doctype html><title>Pad</title>${links}`);
    const pad = await connectPad(page);
    await pad.tap("down");
    await pad.hold("y");
    // Launcher opens browse-first; Y opens the on-screen keyboard.
    await expect.poll(() => pad.launcherText()).toBe("");
    expect(await pad.keyboardIsOpen()).toBe(false);
    await pad.tap("y");
    await expect.poll(() => pad.keyboardIsOpen()).toBe(true);
    await pad.tap("a");
    await pad.tap("right");
    await pad.tap("a");
    await expect.poll(() => pad.launcherText()).toBe("gh");
    await pad.tap("x");
    await expect.poll(() => pad.launcherText()).toBe("g");
    // Closing the keyboard leaves the lists, and closing those leaves the page.
    await pad.tap("b");
    expect(await pad.keyboardIsOpen()).toBe(false);
    expect(await pad.launcherText()).toBe("g");
    await pad.tap("b");
    await expect.poll(() => pad.launcherText()).toBe(null);
  });

  test("our own new tab closes like any other, by holding B", async ({
    context,
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage(`<!doctype html><title>Page</title><a href="#">x</a>`);
    const pad = await connectPad(page);
    await pad.tap("down");
    const opening = context.waitForEvent("page");
    await pad.hold("view");
    const start = await opening;
    const startPad = await connectPad(start);
    await expect.poll(() => startPad.launcherText()).not.toBeNull();
    const closed = start.waitForEvent("close");
    await startPad.tap("b");
    expect(start.isClosed()).toBe(false);
    await startPad.down("b");
    await expect.poll(() => startPad.holdShown()).toContain("Close tab");
    await closed;
  });

  test("a new tab opens on the start page and can be left by pad", async ({
    context,
    frontTab,
    openTestPage,
    connectPad,
  }) => {
    const page = await openTestPage(`<!doctype html><title>Origin</title>${links}`);
    const pad = await connectPad(page);
    const opened = context.waitForEvent("page");
    await pad.hold("view");
    const start = await opened;
    await expect(start).toHaveURL(/start\.html$/);
    const startPad = await connectPad(start);
    await startPad.tap("lb");
    await expect.poll(frontTab).toBe("Origin");
  });
});
