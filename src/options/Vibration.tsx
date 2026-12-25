import { useRef, useState } from "react";

import { Icon } from "../overlays/Icon.tsx";
import { buttonStyle } from "./controls.tsx";

const LENGTH_MS = 450;

/** Shakes the controller, and its picture along with it. */
export function VibrationTest({ isOn }: { isOn: boolean }) {
  const icon = useRef<HTMLSpanElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const test = async () => {
    icon.current?.animate(
      [0, -9, 8, -7, 6, -4, 2, 0].map((degrees, index) => ({
        rotate: `${degrees}deg`,
        translate: `${index % 2 === 0 ? 2 : -2}px 0`,
      })),
      { duration: LENGTH_MS },
    );
    const pad = navigator.getGamepads().find((candidate) => candidate !== null);
    if (!pad) {
      setProblem("No controller found. Press a button on it first.");
      return;
    }
    try {
      const result = await pad.vibrationActuator?.playEffect("dual-rumble", {
        duration: LENGTH_MS,
        strongMagnitude: 0.7,
        weakMagnitude: 0.9,
      });
      setProblem(result ? null : "This controller cannot vibrate here.");
    } catch {
      setProblem("This controller cannot vibrate here.");
    }
  };

  return (
    <>
      {problem && (
        <span role="status" className="max-w-48 text-right text-sm text-amber-300">
          {problem}
        </span>
      )}
      <button type="button" className={buttonStyle} disabled={!isOn} onClick={() => void test()}>
        <span ref={icon}>
          <Icon name="vibration" className="size-7" />
        </span>
        Test
      </button>
    </>
  );
}
