import { useSyncExternalStore } from "react";

export const STEPS = ["press", "found", "move", "inside", "watch", "hold", "ready"] as const;

export type Step = (typeof STEPS)[number];

/**
 * Steps from "move" on are in the address and in the history, so B goes back through them as it does
 * anywhere else. A card that is open comes after a slash.
 */
export interface Route {
  step: Exclude<Step, "found">;
  open: string | null;
}

const CHANGE = "welcome:route";

function subscribe(listener: () => void): () => void {
  for (const type of ["popstate", CHANGE]) {
    addEventListener(type, listener);
  }
  return () => {
    for (const type of ["popstate", CHANGE]) {
      removeEventListener(type, listener);
    }
  };
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  const [name, open = null] = hash.slice(1).split("/");
  const step = STEPS.find((candidate) => candidate === name);
  return step && step !== "found" ? { step, open } : { step: "press", open: null };
}

export function go(step: Step, open?: string): void {
  const url = `#${step}${open ? `/${open}` : ""}`;
  // Trying out the controller is not something to go back to: Handheld is running by then.
  if (location.hash === "") {
    history.replaceState(null, "", url);
  } else {
    history.pushState(null, "", url);
  }
  dispatchEvent(new Event(CHANGE));
}

export function stepAfter(step: Step): Step {
  // Without a controller there is none to try out.
  return step === "press" ? "move" : (STEPS[STEPS.indexOf(step) + 1] ?? "ready");
}
