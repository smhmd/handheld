import { detectFamily, type PadFamily } from "../pad/glyphs.ts";
import { type Settings } from "../shared/settings.ts";
import { type LivePad, useLivePad } from "./live-pad.ts";

export interface Controller {
  /** Null until something is pressed: browsers hide controllers before that. */
  pad: LivePad | null;
  /** Its id, or that of the one used last. */
  id: string;
  /** Whose symbols to show. */
  family: PadFamily;
  swapped: boolean;
}

/** The controller in hand together with how it is set up, as the host sees both. */
export function useController(settings: Settings, lastId: string): Controller {
  const pad = useLivePad();
  const id = pad?.id ?? lastId;
  const { glyphs, swapConfirm } = settings;
  return {
    pad,
    id,
    family: glyphs === "auto" ? detectFamily(id) : glyphs,
    swapped: swapConfirm === "auto" ? detectFamily(id) === "nintendo" : swapConfirm === "on",
  };
}

/** The id of the controller last used on any page since the browser started. */
export async function lastPadId(): Promise<string> {
  const { padId } = await chrome.storage.session.get("padId");
  return typeof padId === "string" ? padId : "";
}

/** What to call it. Many controllers pass for an Xbox one, so only a real one is called that. */
export function controllerName(id: string): string {
  if (/dualsense|0ce6|0df2/i.test(id)) {
    return "a DualSense controller";
  }
  switch (detectFamily(id)) {
    case "playstation":
      return "a PlayStation controller";
    case "nintendo":
      return "a Switch controller";
    default:
      return /045e|xbox/i.test(id) && !/xinput/i.test(id)
        ? "an Xbox controller"
        : "an Xbox-style controller";
  }
}
