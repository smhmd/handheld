import { headingOf } from "../../src/pad/reader.ts";
import { type AgentCommand, type AgentReply } from "../../src/shared/messages.ts";
import { random } from "../random.ts";

/**
 * A stand-in for a person with a controller. They see a page and want something on it, and press
 * the obvious direction until the ring is there. Nothing here knows how the agent chooses, so any
 * two versions of it can be compared.
 */

type Dir = "up" | "down" | "left" | "right";

/** The parts of an agent used here. Some are private to it, which does not matter at run time. */
export interface Driven {
  run(command: AgentCommand): Promise<AgentReply>;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One trip, and where each press led. */
export interface Trip {
  trip: string;
  hasArrived: boolean;
  trail: string[];
}

export interface BenchResult {
  trips: number;
  arrived: number;
  /** Presses on trips that arrived. */
  presses: number;
  /** Direction presses on every trip. */
  moves: number;
  deadEnds: number;
  /** Moves that went against the direction pressed. */
  backwards: number;
  /** Things right in the way, of the same kind and in the same column or row, that a move passed over. */
  skipped: number;
  /** Presses between two directions, with something to go to in that corner. */
  diagonals: number;
  /** Those that ended right below, above or beside all the same. */
  straightened: number;
  /** Moves that ended well aside of where they pointed, of those that can be told. */
  surprises: number;
  landings: number;
  reversals: number;
  reversed: number;
  /** Surveys of the page, and presses that the check of their maps had to redirect. */
  surveys: number;
  repairs: number;
  times: number[];
  clickable: number;
  journeys: Trip[];
}

const CLICKABLE =
  "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=switch], [role=tab], [role=combobox], [role=slider], [role=menuitem], [role=checkbox]";
/** Enough for a list of fifty. People hold the button down for those. */
const MAX_PRESSES = 60;
/** Presses that only scroll, before someone concludes that this is not the way. */
const PATIENCE = 4;
const OPPOSITE: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };

function boxOf(element: Element): Box {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return { left, top, right, bottom };
}

const middle = (box: Box) => ({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 });
const width = (box: Box) => box.right - box.left;
const height = (box: Box) => box.bottom - box.top;
const overlap = (a0: number, a1: number, b0: number, b1: number) =>
  Math.min(a1, b1) - Math.max(a0, b0);

/** The empty space between two boxes. */
function gap(a: Box, b: Box): number {
  return Math.hypot(
    Math.max(0, a.left - b.right, b.left - a.right),
    Math.max(0, a.top - b.bottom, b.top - a.bottom),
  );
}

const spot = ({ left, top, right, bottom }: Box): string =>
  `@${Math.round(left)},${Math.round(top)} ${Math.round(right - left)}x${Math.round(bottom - top)}`;

function nameOf(element: Element): string {
  const text = element.getAttribute("aria-label") ?? element.textContent ?? "";
  return `${element.localName} "${text.replaceAll(/\s+/g, " ").trim().slice(0, 30)}"`;
}

/** The parent as drawn: through slots and out of shadow roots. */
function parentOf(element: Element): Element | null {
  const root = element.getRootNode();
  return (
    element.assignedSlot ?? element.parentElement ?? (root instanceof ShadowRoot ? root.host : null)
  );
}

function contains(outer: Element, inner: Element | null): boolean {
  for (let at = inner; at; at = parentOf(at)) {
    if (at === outer) {
      return true;
    }
  }
  return false;
}

/** Pages do not change shape during a trip, so finding what is in shadow roots is done once. */
let shadows: ShadowRoot[] | null = null;

function clickables(): Element[] {
  if (!shadows) {
    shadows = [];
    const roots: (Document | ShadowRoot)[] = [document];
    for (const root of roots) {
      for (const { shadowRoot, localName } of root.querySelectorAll("*")) {
        if (shadowRoot && localName !== "handheld-ui") {
          roots.push(shadowRoot);
          shadows.push(shadowRoot);
        }
      }
    }
  }
  return [document, ...shadows].flatMap((root) => Array.from(root.querySelectorAll(CLICKABLE)));
}

function hitAt(x: number, y: number): Element | null {
  let hit = document.elementFromPoint(x, y);
  for (;;) {
    const inner = hit?.shadowRoot?.elementFromPoint(x, y);
    if (!inner || inner === hit) {
      return hit;
    }
    hit = inner;
  }
}

/** What stays on screen cannot have been scrolled past. */
function isPinned(element: Element): boolean {
  for (let above: Element | null = element; above; above = parentOf(above)) {
    if (/fixed|sticky/.test(getComputedStyle(above).position)) {
      return true;
    }
  }
  return false;
}

/** Everything a person would call clickable that can be seen and hit right now. */
function visible(): Element[] {
  return clickables().filter((element) => {
    if (element.matches(":disabled, [aria-hidden=true]") || element.closest("[inert]")) {
      return false;
    }
    const box = boxOf(element);
    const { x, y } = middle(box);
    if (width(box) < 8 || height(box) < 8 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) {
      return false;
    }
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      return false;
    }
    const hit = hitAt(x, y);
    return hit !== null && (contains(element, hit) || contains(hit, element));
  });
}

const frame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

function isBox(value: unknown): value is Box {
  return typeof value === "object" && value !== null && "left" in value && "bottom" in value;
}

function field(source: object, name: string): unknown {
  return name in source ? Reflect.get(source, name) : undefined;
}

/** What someone holds, and how well they point with it, in degrees. */
export interface Person {
  /**
   * A D-pad; a stick pushed in whichever of eight directions is nearest to the goal, of which only
   * the nearest of four is heard (`stick`) or all (`aim`); or a stick of which all eight are heard
   * though they think in four (`thumb`).
   */
  uses: "dpad" | "stick" | "aim" | "thumb";
  error: number;
}

const AXES: Record<Dir, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** All the directions a stick is pushed in. */
const EIGHT = Object.values(AXES).flatMap((a) => [
  a,
  { x: (a.x - a.y) * Math.SQRT1_2, y: (a.x + a.y) * Math.SQRT1_2 },
]);

const turned = ({ x, y }: { x: number; y: number }, degrees: number) => {
  const by = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(by) - y * Math.sin(by), y: x * Math.sin(by) + y * Math.cos(by) };
};

/** Degrees between two directions. */
function between(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const cos = (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y) || 1);
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
}

/** A move that ends further than this from where they pointed was not what they meant. */
const SURPRISE = 60;

export async function runSessions(
  agent: Driven,
  seed: number,
  trips: number,
  person: Person = { uses: "dpad", error: 0 },
): Promise<BenchResult> {
  const result: BenchResult = {
    trips: 0,
    arrived: 0,
    presses: 0,
    moves: 0,
    deadEnds: 0,
    backwards: 0,
    skipped: 0,
    diagonals: 0,
    straightened: 0,
    surprises: 0,
    landings: 0,
    reversals: 0,
    reversed: 0,
    surveys: 0,
    repairs: 0,
    times: [],
    clickable: 0,
    journeys: [],
  };
  const focused = (): Element | null => {
    const focus = field(agent, "focus");
    return focus instanceof Element ? focus : null;
  };
  const ring = (): Box | null => {
    if (!focused()) {
      return null;
    }
    const locate: unknown = field(agent, "focusRect");
    const box: unknown = typeof locate === "function" ? locate.call(agent) : null;
    return isBox(box) ? { ...box } : null;
  };
  /** Everything focus can land on by moving, where it is now. */
  const stops = (): Box[] => {
    const surveyor = field(agent, "surveyor");
    const last = surveyor && typeof surveyor === "object" ? field(surveyor, "last") : null;
    const all: unknown = last && typeof last === "object" ? field(last, "stops") : null;
    return (Array.isArray(all) ? all : []).flatMap((stop: unknown) => {
      const element: unknown = stop && typeof stop === "object" ? field(stop, "element") : null;
      return element instanceof Element ? [boxOf(element)] : [];
    });
  };
  /** Where the last move began. */
  let cameFrom: Element | null = null;
  const where = (): string => {
    const [focus, box] = [focused(), ring()];
    return focus && box ? `${nameOf(focus)} ${spot(box)}` : "nothing";
  };
  const isInside = (): boolean => field(agent, "inside") instanceof Element;
  const rest = async (): Promise<void> => {
    const scroller = field(agent, "scroller");
    for (let wait = 0; wait < 40; wait += 1) {
      const moving: unknown =
        scroller && typeof scroller === "object" ? field(scroller, "isMoving") : null;
      if (typeof moving !== "function" || moving.call(scroller) !== true) {
        break;
      }
      await frame();
    }
  };
  /** What the browser finds the time for between two presses. Scripts of saved pages have no timers. */
  const idle = (): void => {
    const surveyor = field(agent, "surveyor");
    const last = surveyor && typeof surveyor === "object" ? field(surveyor, "last") : null;
    if (!surveyor || !last || typeof last !== "object" || field(last, "repairs") !== null) {
      return;
    }
    const check: unknown = field(surveyor, "check");
    if (typeof check === "function") {
      check.call(surveyor);
    }
    result.surveys += 1;
    result.repairs += Number(field(last, "repairs"));
  };
  const scrolled = (): number => {
    let total = scrollX + scrollY;
    for (let at = focused(); at; at = at.parentElement) {
      total += at.scrollTop + at.scrollLeft;
    }
    return total;
  };

  const press = async (
    dir: Dir,
    aim: { x: number; y: number } = AXES[dir],
  ): Promise<"moved" | "scrolled" | "stuck"> => {
    const from = ring();
    const focus = focused();
    const scroll = scrolled();
    const before = visible();
    const corners = stops();
    const returnsTo = cameFrom;
    const boxes = new Map(before.map((element) => [element, boxOf(element)]));
    const { aside } = headingOf(aim);
    const isHeard = person.uses === "aim" || person.uses === "thumb";
    const started = performance.now();
    await agent.run({
      type: "move",
      dir,
      // Earlier versions are told the exact angle instead, and work the rest out themselves.
      ...(isHeard ? { aim, ...(aside ? { aside } : {}) } : {}),
    });
    result.times.push(performance.now() - started);
    result.moves += 1;
    await rest();
    idle();
    const to = ring();
    const after = focused();
    cameFrom = after === focus ? cameFrom : focus;
    const hasScrolled = Math.abs(scrolled() - scroll) > 2;
    if (after === focus) {
      if (hasScrolled) {
        return "scrolled";
      }
      if (from) {
        const isPast = (box: Box, way: Dir): boolean =>
          way === "left"
            ? box.right <= from.left + 8
            : way === "right"
              ? box.left >= from.right - 8
              : way === "up"
                ? box.bottom <= from.top + 8
                : box.top >= from.bottom - 8;
        // Pushed between two directions, that way is where both are.
        const beyond = [...boxes].filter(
          ([element, box]) =>
            element !== focus &&
            isPast(box, dir) &&
            (!aside || person.uses !== "aim" || isPast(box, aside)),
        );
        if (beyond.length > 0) {
          result.deadEnds += 1;
        }
      }
      return "stuck";
    }
    if (from && to && after) {
      // Compared where things were before any scrolling.
      const at = boxes.get(after) ?? null;
      const [a, b] = [middle(from), at ? middle(at) : null];
      if (b && at) {
        const shifted = at.top - boxOf(after).top;
        const ends = middle({ ...to, top: to.top + shifted, bottom: to.bottom + shifted });
        // Going into something that is all around them leads nowhere in particular.
        if (Math.hypot(ends.x - a.x, ends.y - a.y) > 8) {
          result.landings += 1;
          const went = { x: ends.x - a.x, y: ends.y - a.y };
          result.surprises +=
            between(person.uses === "thumb" ? AXES[dir] : aim, went) > SURPRISE ? 1 : 0;
        }
        if (aside && person.uses !== "thumb" && after !== returnsTo) {
          const landed = { ...to, top: to.top + shifted, bottom: to.bottom + shifted };
          // Seen from the middle of the ring, and about as far on as what they landed on.
          const reach = Math.max(gap(landed, from) + height(landed), 80);
          const isThere = (box: Box): boolean =>
            (aim.x < 0 ? box.right < a.x : box.left > a.x) &&
            (aim.y < 0 ? box.bottom <= from.top + 8 : box.top >= from.bottom - 8) &&
            box.bottom > 0 &&
            box.top < innerHeight &&
            gap(box, from) <= reach;
          if (corners.some(isThere)) {
            result.diagonals += 1;
            const isStraight =
              (landed.left <= a.x && landed.right >= a.x) ||
              (landed.top <= a.y && landed.bottom >= a.y);
            result.straightened += isStraight ? 1 : 0;
          }
        }
        const along =
          dir === "left"
            ? a.x - b.x
            : dir === "right"
              ? b.x - a.x
              : dir === "up"
                ? a.y - b.y
                : b.y - a.y;
        if (along < -8 && !isInside()) {
          result.backwards += 1;
        }
        const vertical = dir === "up" || dir === "down";
        // The whole ring, card and all: what is inside a card is stepped over on purpose.
        const shift = at ? at.top - boxOf(after).top : 0;
        const target = at && { ...to, top: to.top + shift, bottom: to.bottom + shift };
        if (vertical && target) {
          const [low, high] =
            dir === "down" ? [from.bottom, target.top] : [target.bottom, from.top];
          const passed = [...boxes].some(
            ([element, box]) =>
              element !== after &&
              element !== focus &&
              element.localName === after.localName &&
              box.top >= low - 2 &&
              box.bottom <= high + 2 &&
              overlap(box.left, box.right, target.left, target.right) >
                Math.min(width(box), width(target)) * 0.5 &&
              overlap(box.left, box.right, from.left, from.right) > 0,
          );
          if (passed) {
            result.skipped += 1;
          }
        }
      }
    }
    return "moved";
  };

  /** Whether the ring is on what they wanted, or on the card that A opens it from. */
  const isThere = (goal: Element): boolean => {
    const focus = focused();
    if (!focus) {
      return false;
    }
    if (contains(goal, focus) || contains(focus, goal)) {
      return true;
    }
    return (
      focus instanceof HTMLAnchorElement &&
      goal instanceof HTMLAnchorElement &&
      focus.href === goal.href
    );
  };

  await agent.run({ type: "wake" });
  await rest();
  for (let trip = 0; trip < trips; trip += 1) {
    // Every version gets the same trips, whatever happened on the ones before.
    const next = random(seed * 1000 + trip);
    const here = focused();
    const isFar = trip % 3 === 2;
    const all = visible();
    result.clickable = Math.max(result.clickable, all.length);
    let pool = all;
    if (isFar) {
      // Something further down, seen while scrolling past it earlier.
      pool = clickables().filter((element) => {
        const { top, bottom, right, left } = boxOf(element);
        return (
          bottom - top >= 8 &&
          right - left >= 8 &&
          top > innerHeight &&
          top < innerHeight * 2.5 &&
          left >= 0 &&
          right <= innerWidth &&
          !element.matches(":disabled, [aria-hidden=true]") &&
          element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
          !isPinned(element)
        );
      });
    }
    const goals = pool.filter((element) => element !== here && !isThere(element));
    const goal = goals[Math.floor(next() * goals.length)];
    if (!goal) {
      continue;
    }
    result.trips += 1;
    let count = 0;
    const trail: string[] = [];
    let patience = PATIENCE;
    /** The last press, if the goal is no nearer again, or stays put as the page goes by. They try sideways next. */
    let doubted: Dir | null = null;
    let idlePresses = 0;
    /** What was tried at each place without getting closer. People do not repeat what did not help. */
    const tried = new Map<Element | null, Set<string>>();
    for (; count < MAX_PRESSES && !isThere(goal); count += 1) {
      const from = ring();
      const focus = focused();
      if (!from) {
        await press("down");
        trail.push(`down: ${where()}`);
        continue;
      }
      const useless = tried.get(focus) ?? new Set<string>();
      tried.set(focus, useless);
      const want = boxOf(goal);
      const aim = middle(want);
      const isWithin =
        aim.x > from.left && aim.x < from.right && aim.y > from.top && aim.y < from.bottom;
      if (isWithin && !isInside() && !useless.has("X")) {
        useless.add("X");
        await agent.run({ type: "look-inside" });
        await rest();
        trail.push(`X: ${where()}`);
        continue;
      }
      const at = middle(from);
      const vertical: Dir = aim.y > at.y ? "down" : "up";
      const horizontal: Dir = aim.x > at.x ? "right" : "left";
      const sameRow =
        overlap(from.top, from.bottom, want.top, want.bottom) >
        Math.min(height(from), height(want)) * 0.5;
      const sameColumn = want.left < from.right && want.right > from.left;
      const wanted: Dir[] =
        (sameRow || vertical === doubted) && !sameColumn
          ? [horizontal, vertical]
          : [vertical, horizontal];
      const order = [...wanted, OPPOSITE[wanted[1] ?? "up"], OPPOSITE[wanted[0] ?? "up"]];
      /** How far their thumb is off this time, with a normal spread. */
      const miss = (): number =>
        Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()) * person.error;
      let pointed: { x: number; y: number } | undefined;
      if (person.uses === "stick" || person.uses === "aim") {
        // They point straight at it, more or less, and what they push is the nearest direction.
        const towards = { x: aim.x - at.x, y: aim.y - at.y };
        const hears = (way: { x: number; y: number }): string => {
          const { dir, aside } = headingOf(way);
          return aside && person.uses === "aim" ? `${dir}+${aside}` : dir;
        };
        const meant = EIGHT.toSorted((a, b) => between(a, towards) - between(b, towards)).find(
          (way) => !useless.has(hears(way)),
        );
        if (!meant) {
          break;
        }
        pointed = turned(meant, miss());
      }
      const pushed = pointed && headingOf(pointed);
      const dir = pushed?.dir ?? order.find((option) => !useless.has(option));
      if (!dir) {
        break;
      }
      const heading =
        pointed ??
        (person.uses === "thumb"
          ? turned(AXES[dir], Math.min(44, Math.max(-44, miss())))
          : AXES[dir]);
      const heard =
        pushed?.aside && person.uses === "aim" ? (`${dir}+${pushed.aside}` as const) : dir;
      const was = gap(from, want);
      const scroll = scrolled();
      const outcome = await press(dir, heading);
      trail.push(`${heard}: ${outcome === "moved" ? where() : outcome}`);
      const now = ring();
      if (outcome === "stuck" || (now && gap(now, boxOf(goal)) >= was - 4)) {
        patience -= outcome === "scrolled" ? 1 : 0;
        if (outcome !== "scrolled" || patience <= 0) {
          useless.add(heard);
        }
      }
      const isPassing = Math.abs(scrolled() - scroll) > 2;
      const isPinnedGoal = isPassing && Math.abs(boxOf(goal).top - want.top) < 2;
      idlePresses = now && gap(now, boxOf(goal)) >= was - 4 ? idlePresses + 1 : 0;
      doubted = isPinnedGoal || idlePresses > 1 ? dir : null;
      if (outcome === "moved" && next() < 0.15) {
        await press(OPPOSITE[dir], { x: -heading.x, y: -heading.y });
        const returned = ring();
        result.reversals += 1;
        if (
          returned &&
          Math.abs(width(returned) - width(from)) < 8 &&
          Math.abs(returned.left - from.left) < 8
        ) {
          result.reversed += 1;
        } else {
          trail.push(`turned back from there to ${where()}`);
        }
        await press(dir, heading);
      }
    }
    const hasArrived = isThere(goal);
    if (hasArrived) {
      result.arrived += 1;
      result.presses += count;
    }
    result.journeys.push({
      trip: `to ${nameOf(goal)} ${spot(boxOf(goal))} from ${here ? nameOf(here) : "nothing"}`,
      hasArrived,
      trail,
    });
    // The next trip starts from here, and from the same view of the page.
    goal.scrollIntoView({ block: "center", behavior: "instant" });
    await agent.run({ type: "focus-at", ...middle(boxOf(goal)) });
    await rest();
  }
  return result;
}
