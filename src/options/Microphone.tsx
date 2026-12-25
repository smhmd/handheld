import { useState } from "react";

import { buttonStyle, Row } from "./controls.tsx";

const STATUS: Record<PermissionState, string> = {
  granted: "Allowed. Press View while the keyboard is open to talk.",
  prompt: "Chrome will ask once. Its question needs touch or a mouse.",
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
    <Row label="Voice typing" hint={STATUS[state]}>
      {state === "prompt" && (
        <button type="button" className={buttonStyle} onClick={() => void allow()}>
          Allow microphone
        </button>
      )}
    </Row>
  );
}
