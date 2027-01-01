import { type Settings } from "../shared/settings.ts";

export type Cue = "move" | "select" | "back" | "edge" | "open";

const RUMBLE: Record<Cue, { duration: number; weak: number; strong: number }> = {
  move: { duration: 12, weak: 0.18, strong: 0 },
  select: { duration: 28, weak: 0.4, strong: 0.12 },
  back: { duration: 22, weak: 0.25, strong: 0.08 },
  edge: { duration: 45, weak: 0.1, strong: 0.4 },
  open: { duration: 30, weak: 0.35, strong: 0.1 },
};

const TONES: Record<Cue, { from: number; to: number; length: number; gain: number }> = {
  move: { from: 540, to: 520, length: 0.035, gain: 0.025 },
  select: { from: 620, to: 880, length: 0.08, gain: 0.05 },
  back: { from: 560, to: 380, length: 0.08, gain: 0.045 },
  edge: { from: 170, to: 140, length: 0.07, gain: 0.05 },
  open: { from: 440, to: 660, length: 0.1, gain: 0.045 },
};

/** Empty where the site keeps controllers from its pages. */
function readPads(): (Gamepad | null)[] {
  try {
    return navigator.getGamepads();
  } catch {
    return [];
  }
}

/** Optional rumble and sound. Both are too subtle to notice missing, so failures are ignored. */
export class Feedback {
  private audio: AudioContext | null = null;

  play(cue: Cue, settings: Settings, padIndex: number): void {
    if (settings.haptics) {
      const { duration, weak, strong } = RUMBLE[cue];
      const pad = readPads()[padIndex];
      pad?.vibrationActuator
        ?.playEffect("dual-rumble", { duration, weakMagnitude: weak, strongMagnitude: strong })
        .catch(() => null);
    }
    if (settings.sounds) {
      this.tone(cue);
    }
  }

  private tone(cue: Cue): void {
    const audio = (this.audio ??= new AudioContext());
    const { from, to, length, gain } = TONES[cue];
    const start = audio.currentTime;
    const oscillator = new OscillatorNode(audio, { type: "sine", frequency: from });
    const volume = new GainNode(audio, { gain });
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
}
