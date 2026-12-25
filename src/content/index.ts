import { Agent } from "../agent/agent.ts";
import { connectFrames } from "../agent/frames.ts";
import { Host } from "../host/host.ts";
import { ask, type AgentEvent, type Push } from "../shared/messages.ts";
import { loadSettings, onSettingsChange } from "../shared/settings.ts";

/** A game's frame is at least this big. Smaller ones polling the pad are ads or trackers. */
const GAME_AREA = 480 * 270;
const isTop = window === top;
const isStartPage =
  location.protocol === "chrome-extension:" && document.documentElement.dataset["page"] === "start";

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
  const agent = new Agent(emit);
  onPush((message, _sender, reply) => {
    if (message.type !== "command") {
      return false;
    }
    commanded = message.command.type !== "sleep";
    void agent.run(message.command).then(reply);
    return true;
  });
  document.addEventListener("pad-mode:native-pad", () => {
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
  let native = false;
  // Listening starts before settings load, or an early report would be missed.
  document.addEventListener("pad-mode:native-pad", () => {
    native = true;
    host?.onNativePad();
  });
  onPush((message) => {
    if (message.type === "event") {
      host?.onAgentEvent(message.frameId, message.event);
    } else if (message.type === "voice") {
      host?.onVoice(message.event);
    } else if (message.type === "notice") {
      host?.onNotice(message.notice);
    }
    return false;
  });
  onOtherInput((input) => host?.yieldTo(input));

  const settings = await loadSettings();
  const agent = new Agent((event) => host?.onAgentEvent(0, event));
  const created = new Host({ agent, settings, startPage: isStartPage });
  host = created;
  if (native) {
    created.onNativePad();
  }
  onSettingsChange((next) => created.updateSettings(next));

  /** Carries on from another page or tab, with whichever input was in use there. */
  const resume = async (): Promise<void> => {
    if (document.hidden) {
      return;
    }
    const session = await ask("hello", {});
    if (session?.awake) {
      created.resume(session.padId);
    } else {
      created.yieldTo("pointer");
    }
  };
  document.addEventListener("visibilitychange", () => void resume());
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => void resume(), { once: true });
  } else {
    void resume();
  }
}

connectFrames();
if (isTop) {
  void startTopFrame();
} else {
  startChildFrame();
}
