import { type PadState } from "../pad/reader.ts";
import { type Link } from "./link.ts";

/**
 * Firefox only. It has no page that outlives the others and may read the controller, so the one in
 * front says what it looks like from there. All that is made of it happens in the session.
 */

export function padsHere(): PadState[] | null {
  try {
    return [...navigator.getGamepads()]
      .filter((pad) => pad !== null)
      .map(({ id, index, connected, axes, buttons }) => ({
        id,
        index,
        connected,
        axes: [...axes],
        buttons: buttons.map(({ pressed, touched, value }) => ({ pressed, touched, value })),
      }));
  } catch {
    return null;
  }
}

/** False where the site keeps controllers from its pages, or the browser from sites without HTTPS. */
export const canReadPads = (): boolean => "getGamepads" in navigator && padsHere() !== null;

const isInUse = ({ axes, buttons }: PadState): boolean =>
  buttons.some(({ value }) => value > 0) || axes.some((axis) => Math.abs(axis) > 0.05);

const atRest = (pad: PadState): PadState => ({
  ...pad,
  axes: pad.axes.map(() => 0),
  buttons: pad.buttons.map(() => ({ pressed: false, touched: false, value: 0 })),
});

export function sharePads(link: Link): void {
  let frame = 0;
  let wasInUse = true;
  let hasSpoken = false;
  const start = (): void => {
    if (frame === 0 && !document.hidden) {
      frame = requestAnimationFrame(read);
    }
  };
  const read = (): void => {
    frame = 0;
    const pads = canReadPads() ? padsHere() : null;
    if (!pads || pads.length === 0) {
      // Until one connects, pages cost nothing.
      return;
    }
    start();
    const inUse = pads.some(isInUse);
    // Every frame while something is pressed, since that is also the session's only clock.
    if (inUse || wasInUse) {
      if (!link.isOpen && hasSpoken) {
        // The session was put to sleep meanwhile. It has to know that this is a new press.
        link.open();
        link.send({ type: "pads", pads: pads.map(atRest) });
      }
      link.send({ type: "pads", pads });
      hasSpoken = true;
    }
    wasInUse = inUse;
  };
  for (const type of ["gamepadconnected", "pageshow", "focus"]) {
    addEventListener(type, start);
  }
  document.addEventListener("visibilitychange", start);
  addEventListener("gamepaddisconnected", () => link.send({ type: "pads", pads: [] }));
  start();
}
