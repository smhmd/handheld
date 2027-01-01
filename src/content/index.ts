import { Agent } from "../agent/agent.ts";
import { connectFrames } from "../agent/frames.ts";
import { Host } from "../host/host.ts";
import { Link } from "../host/link.ts";
import { canReadPads, sharePads } from "../host/page-pads.ts";
import { ask, type AgentEvent, type Push } from "../shared/messages.ts";
import { loadSettings, onSettingsChange } from "../shared/settings.ts";
import { siteMode, usesPadNatively } from "../shared/sites.ts";

/** A game's frame is at least this big. Smaller ones polling the pad are ads or trackers. */
const GAME_AREA = 480 * 270;
const isTop = window === top;
const isStartPage =
  (location.protocol === "chrome-extension:" || location.protocol === "moz-extension:") &&
  document.documentElement.dataset["page"] === "start";

type Listener = (message: Push, sender: unknown, reply: (value: unknown) => void) => boolean;

function onPush(listener: Listener): void {
  chrome.runtime.onMessage.addListener((message: Push, sender, reply) =>
    message.to === "frame" ? listener(message, sender, reply) : false,
  );
}

/** Reports real input only: our own events are untrusted, and still mice also send moves. */
function onOtherInput(listener: (input: "keyboard" | "pointer") => void): void {
  const options = { capture: true, passive: true };
  let last: { x: number; y: number } | null = null;
  addEventListener(
    "mousemove",
    ({ isTrusted, screenX: x, screenY: y }) => {
      const moved = last ? Math.hypot(x - last.x, y - last.y) : 0;
      if (isTrusted && moved > 3) {
        listener("pointer");
      }
      if (!last || moved > 3) {
        last = { x, y };
      }
    },
    options,
  );
  for (const type of ["mousedown", "wheel", "touchstart"]) {
    addEventListener(type, (event) => event.isTrusted && listener("pointer"), options);
  }
  addEventListener("keydown", (event) => event.isTrusted && listener("keyboard"), options);
}

function startChildFrame(): void {
  let commanded = false;
  const emit = (event: AgentEvent): void => void ask("frame-event", { event });
  // Set up only once focus comes this way. Most frames are adverts that it never enters.
  let agent: Agent | null = null;
  onPush((message, _sender, reply) => {
    if (message.type !== "command") {
      return false;
    }
    commanded = message.command.type !== "sleep";
    agent ??= new Agent(emit);
    void agent.run(message.command).then(reply);
    return true;
  });
  document.addEventListener("handheld:native-pad", () => {
    if (innerWidth * innerHeight >= GAME_AREA) {
      emit({ type: "native-pad" });
    }
  });
  onOtherInput(() => {
    if (commanded) {
      commanded = false;
      emit({ type: "other-input" });
    }
  });
}

async function startTopFrame(): Promise<void> {
  let host: Host | null = null;
  let isNative = !isStartPage && usesPadNatively(location.host + location.pathname);
  // Listening starts before settings load, or an early report would be missed.
  document.addEventListener("handheld:native-pad", () => {
    isNative = true;
    host?.onNativePad();
    update();
  });
  onPush((message) => {
    if (message.type === "event") {
      host?.onAgentEvent(message.frameId, message.event);
    }
    return false;
  });
  onOtherInput((input) => host?.yieldTo(input));

  let settings = await loadSettings();
  const yields = (): boolean => {
    const mode = isStartPage ? "on" : siteMode(location.hostname, settings.sites);
    return mode === "off" || (mode === "auto" && isNative);
  };
  /** Nothing is set up, or costs anything, before there is a controller in use. */
  const makeHost = (): Host => {
    const agent = new Agent((event) => host?.onAgentEvent(0, event));
    return new Host({ agent, link, settings, isNative, startPage: isStartPage });
  };
  const link = new Link({
    yields: yields(),
    remember: () => ({
      // The first run hands over a controller that is in use already.
      isAwake: host?.awake ?? document.documentElement.dataset["pad"] === "in-use",
      hasCursor: host?.hasCursor ?? false,
    }),
    onMessage: (message) => {
      if (!host && (message.type !== "state" || message.isAwake) && message.type !== "away") {
        host = makeHost();
      }
      host?.receive(message);
      if (IS_FIREFOX && message.type === "state" && message.isAwake && !canReadPads()) {
        host?.explainBlocked();
      }
    },
    onGone: () => host?.leave(),
  });
  if (IS_FIREFOX) {
    sharePads(link);
  }
  const update = (): void => {
    link.yields = yields();
  };
  onSettingsChange((next) => {
    settings = next;
    host?.updateSettings(next);
    update();
  });
}

const CONTENT_GUARD = Symbol.for("handheld:content");
const contentScope = globalThis as typeof globalThis & Record<symbol, boolean | undefined>;

if (!contentScope[CONTENT_GUARD]) {
  contentScope[CONTENT_GUARD] = true;
  connectFrames();
  if (isTop) {
    void startTopFrame();
  } else {
    startChildFrame();
  }
}
