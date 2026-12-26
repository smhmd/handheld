import { Agent } from "../agent/agent.ts";
import { connectFrames } from "../agent/frames.ts";
import { Host } from "../host/host.ts";
import { ask, type AgentEvent, type Push } from "../shared/messages.ts";
import { loadSettings, onSettingsChange } from "../shared/settings.ts";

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

function startTopFrame(): void {
  let host: Host | null = null;
  let native = false;
  // Listening starts before settings load, or an early report would be missed.
  document.addEventListener("handheld:native-pad", () => {
    native = true;
    host?.onNativePad();
  });
  onPush((message) => {
    if (message.type === "event") {
      host?.onAgentEvent(message.frameId, message.event);
    }
    return false;
  });
  onOtherInput((input) => host?.yieldTo(input));

  let creating: Promise<Host> | null = null;
  const create = async (): Promise<Host> => {
    const settings = await loadSettings();
    const agent = new Agent((event) => host?.onAgentEvent(0, event));
    const created = new Host({ agent, settings, startPage: isStartPage });
    host = created;
    if (native) {
      created.onNativePad();
    }
    onSettingsChange((next) => created.updateSettings(next));
    return created;
  };
  const ensureHost = (): Promise<Host> => {
    creating ??= create().catch((error: unknown) => {
      creating = null;
      throw error;
    });
    return creating;
  };
  const hasConnectedPad = (): boolean => {
    try {
      return navigator.getGamepads().some((pad) => pad?.connected === true);
    } catch {
      return false;
    }
  };
  // Until there is a pad, or one was in use on the page before, there is nothing to set up.
  addEventListener(
    "gamepadconnected",
    (event) => {
      const gamepad = "gamepad" in event ? event.gamepad : null;
      const wasActive =
        gamepad !== null &&
        (gamepad.buttons.some((button) => button.pressed) ||
          gamepad.axes.some((axis) => Math.abs(axis) > 0.5));
      void ensureHost().then((created) => {
        if (wasActive && !document.hidden) {
          created.onPadConnected(gamepad.id);
        }
      });
    },
    { once: true },
  );

  /** Carries on from another page or tab, with whichever input was in use there. */
  const resume = async (): Promise<void> => {
    if (document.hidden) {
      return;
    }
    const session = await ask("hello", {});
    if (session?.awake) {
      (await ensureHost()).resume(session.padId);
    } else {
      host?.yieldTo("pointer");
      if (!creating && hasConnectedPad()) {
        void ensureHost();
      }
    }
  };
  document.addEventListener("visibilitychange", () => void resume());
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => void resume(), { once: true });
  } else {
    void resume();
  }
}

const CONTENT_GUARD = Symbol.for("handheld:content");
const contentScope = globalThis as typeof globalThis & Record<symbol, boolean | undefined>;

if (!contentScope[CONTENT_GUARD]) {
  contentScope[CONTENT_GUARD] = true;
  connectFrames();
  if (isTop) {
    startTopFrame();
  } else {
    startChildFrame();
  }
}
