import { useState } from "react";

import { Row } from "./controls.tsx";

const STATUS: Record<PermissionState, string> = {
  granted: "Allowed. Press View while the keyboard is open to talk.",
  prompt: "Not allowed yet. Chrome's question needs touch or a mouse, but only this once.",
  denied: "Blocked. Allow the microphone for this page in Chrome's site settings.",
};

export function Microphone({ initial }: { initial: PermissionState }) {
  const [state, setState] = useState(initial);
  const allow = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) {
        track.stop();
      }
      setState("granted");
    } catch {
      setState((await navigator.permissions.query({ name: "microphone" })).state);
    }
  };
  return (
    <Row label="Microphone for voice typing" hint={STATUS[state]}>
      {state === "prompt" && (
        <button
          type="button"
          className="h-11 shrink-0 rounded-lg bg-blue-600 px-5"
          onClick={() => void allow()}
        >
          Allow
        </button>
      )}
    </Row>
  );
}
