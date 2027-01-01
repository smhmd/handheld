import { expect, test } from "vite-plus/test";

import { BUTTONS, type Button } from "../pad/buttons.ts";
import { type PadState } from "../pad/reader.ts";
import { type ToPage } from "../shared/messages.ts";
import { DEFAULT_SETTINGS } from "../shared/settings.ts";
import { Session } from "./session.ts";

function padWith(held: readonly Button[], axes: number[]): PadState {
  return {
    id: "Xbox",
    index: 0,
    connected: true,
    axes,
    buttons: BUTTONS.map((name) => {
      const pressed = held.includes(name);
      return { pressed, touched: pressed, value: pressed ? 1 : 0 };
    }),
  };
}

/** A browser with some tabs in a row, each with a page that writes down what it is told. */
function browser(tabs: string[], { deaf = [] as string[], yields = [] as string[] } = {}) {
  let strip = tabs.map((name, tabId) => ({ name, tabId }));
  let at = strip.length - 1;
  const heard: string[] = [];
  const done: string[] = [];
  const front = () => {
    const tab = strip[at];
    return tab ? { tabId: tab.tabId, isRestricted: tab.name.startsWith("chrome:") } : null;
  };
  const session = new Session({
    act: async ({ type }) => {
      await Promise.resolve();
      done.push(`${type} ${strip[at]?.name}`);
      if (type === "close") {
        strip = strip.filter((_, index) => index !== at);
        at = Math.min(at, strip.length - 1);
      } else if (type === "previous" || type === "next") {
        at = (at + (type === "next" ? 1 : -1) + strip.length) % strip.length;
      }
      return { isDone: true, front: front() };
    },
    confirm: () => {},
    used: () => {},
    cue: () => {},
  });
  session.setSettings(DEFAULT_SETTINGS);
  const lines = new Map(
    strip.map(({ name, tabId }) => {
      const send = (message: ToPage): void => {
        const { type } = message;
        const what =
          type === "state"
            ? `${type}${message.isAwake ? " awake" : ""}${message.hasCursor ? " cursor" : ""}`
            : "button" in message
              ? `${type} ${message.button}`
              : type === "step"
                ? `${type} ${message.step.dir}`
                : type;
        heard.push(`${name}: ${what}`);
      };
      return [tabId, { send }];
    }),
  );
  const greet = (tabId: number, name: string, isAwake = false): void => {
    const line = lines.get(tabId);
    if (line && !name.startsWith("chrome:") && !deaf.includes(name)) {
      session.connect(tabId, line);
      session.hear(tabId, line, {
        type: "hello",
        yields: yields.includes(name),
        isAwake,
        hasCursor: false,
      });
    }
  };
  for (const { name, tabId } of strip) {
    greet(tabId, name);
  }
  let now = 0;
  session.setFront(front());
  /** Lets some time pass with these held, as often as it is read. */
  const hold = async (held: Button[], ms = 8, axes = [0, 0, 0, 0]): Promise<void> => {
    for (const end = now + ms; now < end;) {
      now += 4;
      session.read([padWith(held, axes)], now);
      await new Promise<void>((resolve) => {
        setTimeout(resolve);
      });
    }
  };
  const tell = (tabId: number, message: Parameters<Session["hear"]>[2]): void => {
    const line = lines.get(tabId);
    if (line) {
      session.hear(tabId, line, message);
    }
  };
  return { session, heard, done, hold, tell, front, lines };
}

test("nine quick presses of LB are nine steps, past pages that cannot answer", async () => {
  const { hold, done, heard } = browser(["a", "b", "chrome://version", "d", "slow", "f"], {
    deaf: ["slow"],
  });
  await hold([]);
  for (let press = 0; press < 9; press += 1) {
    await hold(["lb"]);
    await hold([]);
  }
  expect(done).toEqual(
    ["f", "slow", "d", "chrome://version", "b", "a", "f", "slow", "d"].map(
      (name) => `previous ${name}`,
    ),
  );
  // And no page took one for a press of its own.
  expect(heard.filter((line) => line.includes("tap"))).toEqual([]);
});

test("B held closes tab after tab, each after the same wait, until it is let go", async () => {
  const { hold, done, heard } = browser(["a", "b", "chrome://version", "slow", "e"], {
    deaf: ["slow"],
  });
  await hold([]);
  await hold(["b"], 1400);
  expect(done).toEqual(["close e"]);
  await hold(["b"], 2800);
  expect(done).toEqual(["close e", "close slow", "close chrome://version"]);
  await hold(["b"], 400);
  expect(heard.at(-1)).toBe("b: hold");
  await hold([], 2000);
  expect(done).toHaveLength(3);
  // Letting go is not a tap.
  expect(heard.filter((line) => line.startsWith("b: "))).not.toContain("b: tap b");
});

test("the press that reveals a controller, or wakes it, only shows where focus is", async () => {
  const { session, hold, heard, tell } = browser(["page"]);
  session.read([null], 0);
  await hold(["a"]);
  await hold([]);
  expect(heard.at(-1)).toBe("page: state awake");
  expect(heard.join()).not.toMatch(/tap|down/);
  await hold(["a"]);
  expect(heard.at(-1)).toBe("page: tap a");
  await hold([]);
  tell(0, { type: "asleep" });
  await hold(["a"]);
  expect(heard.at(-1)).toBe("page: state awake");
});

test("with no window in front nothing is heard, and what is held on the way back is not meant for it", async () => {
  const { session, hold, heard, done, front } = browser(["a", "b"]);
  await hold([]);
  await hold(["lb"]);
  await hold([]);
  const [before] = [heard.length];
  session.setFront(null);
  expect(session.isListening).toBe(false);
  session.setFront(front());
  await hold(["rb", "b"], 3000);
  await hold([]);
  expect(done).toEqual(["previous b"]);
  expect(heard.slice(before).filter((line) => /tap|down|hold|step/.test(line))).toEqual([]);
  await hold(["rb"]);
  expect(done).toEqual(["previous b", "next a"]);
});

test("a page that has the controller for itself hears nothing but the switch", async () => {
  const { hold, heard, done } = browser(["other", "game"], { yields: ["game"] });
  await hold([]);
  await hold(["lb"]);
  await hold([]);
  await hold(["b"], 1500);
  await hold([], 20, [1, 0, 0, 0]);
  expect(done).toEqual([]);
  expect(new Set(heard)).toEqual(new Set(["game: unheard"]));
  await hold(["view", "menu"], 800);
  expect(heard.at(-1)).toBe("game: switch");
});

test("the cursor and being awake go along to the next tab, and a button pressed in one does not act in the other", async () => {
  const { session, hold, heard, tell } = browser(["a", "b"]);
  await hold([]);
  await hold(["r3"]);
  await hold([]);
  await hold(["r3"]);
  tell(1, { type: "cursor", isOn: true });
  await hold([]);
  await hold(["x"]);
  session.setFront({ tabId: 0, isRestricted: false });
  await hold([]);
  expect(heard).toContain("a: state awake cursor");
  expect(heard.filter((line) => line.startsWith("a: tap"))).toEqual([]);
});

test("on browser pages B goes back, and the buttons follow the settings", async () => {
  const { session, hold, done } = browser(["chrome://version"]);
  await hold([]);
  await hold(["b"]);
  await hold([]);
  expect(done).toEqual(["go-back chrome://version"]);
  session.setSettings({
    ...DEFAULT_SETTINGS,
    taps: { ...DEFAULT_SETTINGS.taps, x: "reopen-tab" },
  });
  await hold(["x"]);
  await hold([]);
  expect(done.at(-1)).toBe("reopen chrome://version");
});

test("a session that had to start again goes by what the page in front was last told", async () => {
  const { session, hold, heard, lines } = browser(["page"]);
  const [line] = lines.values();
  if (line) {
    session.connect(0, line);
    session.hear(0, line, { type: "hello", yields: false, isAwake: true, hasCursor: true });
  }
  expect(heard.at(-1)).toBe("page: state awake cursor");
  await hold([]);
  await hold(["a"]);
  expect(heard.at(-1)).toBe("page: tap a");
});

test("a controller that lies there is looked at less often, until it is picked up", () => {
  const { session } = browser(["one"]);
  const at = (now: number, held: Button[] = []) => session.read([padWith(held, [0, 0, 0, 0])], now);
  expect(session.read([null], 0)).toBe("absent");
  at(10);
  expect(at(20, ["a"])).toBe("in-use");
  // Between two presses.
  expect(at(2000)).toBe("in-use");
  expect(at(20_000)).toBe("resting");
  expect(at(20_016, ["a"])).toBe("in-use");
});
