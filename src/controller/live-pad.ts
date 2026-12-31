import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

import { BUTTONS, type Button } from "../pad/buttons.ts";
import { type Stick } from "../pad/reader.ts";

/** A controller exactly as it is held now, with nothing swapped or ignored. */
export interface LivePad {
  id: string;
  mapping: string;
  /** By position: "a" is always the bottom button. */
  held: Button[];
  left: Stick;
  right: Stick;
  lt: number;
  rt: number;
}

/** Sticks never rest at exactly zero, and drawing every tremble would be a waste. */
const STEPS = 40;
const round = (value = 0): number => Math.round(value * STEPS) / STEPS;

/** The one with something pressed, else the first. */
function read(): LivePad | null {
  // Firefox can have the whole API turned off.
  if (!("getGamepads" in navigator)) {
    return null;
  }
  const pads = [...navigator.getGamepads()].filter((pad) => pad !== null);
  const pad = pads.find(({ buttons }) => buttons.some(({ pressed }) => pressed)) ?? pads[0];
  if (!pad) {
    return null;
  }
  const { id, mapping, axes, buttons } = pad;
  return {
    id,
    mapping,
    held: BUTTONS.filter((_, index) => buttons[index]?.pressed),
    left: { x: round(axes[0]), y: round(axes[1]) },
    right: { x: round(axes[2]), y: round(axes[3]) },
    lt: round(buttons[6]?.value),
    rt: round(buttons[7]?.value),
  };
}

function isInUse({ held, left, right }: LivePad): boolean {
  return held.length > 0 || Math.hypot(left.x, left.y) > 0.5 || Math.hypot(right.x, right.y) > 0.5;
}

let current: LivePad | null = null;
let key = "null";
let hasBeenUsed = false;
let frame = 0;
const listeners = new Set<() => void>();

function poll(): void {
  frame = requestAnimationFrame(poll);
  const next = read();
  const nextKey = JSON.stringify(next);
  if (nextKey === key) {
    return;
  }
  key = nextKey;
  current = next;
  hasBeenUsed ||= next !== null && isInUse(next);
  for (const listener of listeners) {
    listener();
  }
}

/** Reads the controller on every frame while anyone is listening. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  frame ||= requestAnimationFrame(poll);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
}

export function useLivePad(): LivePad | null {
  return useSyncExternalStore(subscribe, () => current);
}

/** Whether anything has been pressed since the page appeared. */
export function useHasBeenUsed(): boolean {
  return useSyncExternalStore(subscribe, () => hasBeenUsed);
}

/** Calls back when a button that was pressed here is let go, with how long it was down. */
export function useRelease(onRelease: (button: Button, ms: number) => void): void {
  const release = useEffectEvent(onRelease);
  useEffect(() => {
    const already = new Set(current?.held);
    const since = new Map<Button, number>();
    return subscribe(() => {
      const held = new Set(current?.held);
      for (const button of held) {
        if (!already.has(button) && !since.has(button)) {
          since.set(button, performance.now());
        }
      }
      for (const button of already) {
        if (!held.has(button)) {
          already.delete(button);
        }
      }
      for (const [button, start] of since) {
        if (!held.has(button)) {
          since.delete(button);
          release(button, performance.now() - start);
        }
      }
    });
  }, []);
}
