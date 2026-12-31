import { useEffect, useRef, useState } from "react";

import film from "./lighthouse.webm";
import { go } from "./route.ts";
import { Key, type Setup, Stage } from "./Stage.tsx";
import { useAfter } from "./steps.ts";

const DONE_MS = 1200;
const toHold = (): void => go("hold");

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export function Watch({ controller }: Setup) {
  const player = useRef<HTMLDivElement>(null);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [isFull, setIsFull] = useState(false);
  const [done, setDone] = useState({ play: false, skip: false, full: false });

  useEffect(() => {
    const onChange = (): void => {
      const isNow = document.fullscreenElement !== null;
      setIsFull(isNow);
      if (isNow) {
        setDone((before) => ({ ...before, full: true }));
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const isDone = done.play && done.skip && done.full && !isFull;
  useAfter(isDone, DONE_MS, toHold);

  const key = (name: Parameters<typeof Key>[0]["name"]) => (
    <Key name={name} controller={controller} />
  );
  // One thing at a time, whichever has not been done yet.
  const [title, why, point] = !done.play
    ? ([<>Press {key("a")} to play</>, "The same button pauses.", "a"] as const)
    : !done.skip
      ? ([
          <>
            Skip with {key("left")} and {key("right")}
          </>,
          "Ten seconds at a time. Hold to go faster.",
          "right",
        ] as const)
      : !done.full
        ? ([
            <>Press {key("view")} for full screen</>,
            "The same button brings you back.",
            "view",
          ] as const)
        : isFull
          ? ([<>Press {key("view")} to exit full screen</>, "", "view"] as const)
          : (["Good", "That works for videos on every site.", undefined] as const);

  return (
    <Stage controller={controller} title={title} why={why} point={point}>
      <div ref={player} className="player">
        <video
          src={film}
          loop
          playsInline
          preload="auto"
          aria-label="A lighthouse at night"
          onPlay={() => setDone((before) => ({ ...before, play: true }))}
          onSeeked={({ currentTarget }) => {
            // Starting over at the end is a jump too, but not the person's.
            if (currentTarget.currentTime > 0.5 || time < length - 2) {
              setDone((before) => (before.play ? { ...before, skip: true } : before));
            }
          }}
          onTimeUpdate={({ currentTarget }) => setTime(currentTarget.currentTime)}
          onLoadedMetadata={({ currentTarget }) => setLength(currentTarget.duration)}
        />
        {isFull && <p className="caption">{title}</p>}
        <div className="timeline" aria-hidden="true">
          <span>{clock(time)}</span>
          <i>
            <b style={{ width: `${length ? (time / length) * 100 : 0}%` }} />
          </i>
          <span>{clock(length)}</span>
        </div>
      </div>
    </Stage>
  );
}
