import { useEffect, useEffectEvent } from "react";

import {
  type ActionId,
  BINDABLE_BUTTONS,
  type BindableButton,
  type Bindings,
} from "../shared/actions.ts";

/** The button that does something, wherever settings have put it. */
export function buttonFor(
  bindings: Bindings,
  action: ActionId,
  usual: BindableButton,
): BindableButton {
  return bindings[usual] === action
    ? usual
    : (BINDABLE_BUTTONS.find((button) => bindings[button] === action) ?? usual);
}

/** Goes on by itself, a moment after what was asked for is done. */
export function useAfter(isDue: boolean, ms: number, onDue: () => void): void {
  const due = useEffectEvent(onDue);
  useEffect(() => {
    const timer = isDue ? setTimeout(() => due(), ms) : undefined;
    return () => clearTimeout(timer);
  }, [isDue, ms]);
}
