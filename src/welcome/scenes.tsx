import { type ReactNode } from "react";

/** The pictures on the shelf, drawn here so that nothing has to be loaded. 320 by 200. */

function Picture({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {children}
    </svg>
  );
}

export function Dunes() {
  return (
    <Picture>
      <path fill="#f7b267" d="M0 0h320v200H0z" />
      <path fill="#f9c784" d="M0 58h320v142H0z" />
      <circle cx="226" cy="70" r="27" fill="#fff1d0" />
      <path fill="#e8875a" d="M0 122c46-30 92-30 140-8s110 16 180-22v108H0Z" />
      <path fill="#c75f45" d="M0 150c60-34 118-22 168-2s98 14 152-16v68H0Z" />
      <path fill="#8f3f3c" d="M0 182c70-30 132-26 186-12s92 8 134-10v40H0Z" />
      <path fill="#a94f41" d="M168 148c-22 10-40 24-52 42 26-22 52-32 84-34Z" />
    </Picture>
  );
}

const pine = (x: number, y: number, size: number): string =>
  `M${x} ${y - size}l${size * 0.2} ${size * 0.36}h${-size * 0.08}l${size * 0.16} ${size * 0.3}h${-size * 0.1}l${size * 0.16} ${size * 0.34}h${-size * 0.68}l${size * 0.16} ${-size * 0.34}h${-size * 0.1}l${size * 0.16} ${-size * 0.3}h${-size * 0.08}Z`;

export function Pines() {
  const back = [18, 52, 84, 122, 158, 190, 228, 262, 298];
  const front = [-4, 44, 104, 214, 266, 318];
  return (
    <Picture>
      <path fill="#bfe3d0" d="M0 0h320v200H0z" />
      <path fill="#93cdb4" d="M0 96c60-44 104-38 150-14s104 6 170-34v152H0Z" />
      <path fill="#5da58c" d="M0 140c80-28 210-30 320-6v66H0Z" />
      <path
        fill="#3b8270"
        d={back.map((x, i) => pine(x, 160 - (i % 3) * 6, 66 + (i % 4) * 9)).join("")}
      />
      <path fill="#2a6a5c" d="M0 158c90-14 220-12 320 2v40H0Z" />
      <path fill="#17473f" d={front.map((x, i) => pine(x, 204, 100 + (i % 3) * 18)).join("")} />
    </Picture>
  );
}

export function Lighthouse() {
  return (
    <Picture>
      <path fill="#1c2a56" d="M0 0h320v200H0z" />
      <path fill="#27396d" d="M0 74h320v126H0z" />
      <path fill="#364b85" d="M0 112h320v88H0z" />
      <path
        fill="#fff"
        d="M34 26h2v2h-2zM78 54h2v2h-2zM112 20h2v2h-2zM150 62h2v2h-2zM268 24h2v2h-2zM296 60h2v2h-2zM56 88h2v2h-2zM246 90h2v2h-2z"
      />
      <path fill="#ffe9a8" fillOpacity=".9" d="M206 57 0 14v66Z" />
      <path fill="#ffe9a8" fillOpacity=".35" d="M214 57l106-24v46Z" />
      <path fill="#16305c" d="M0 142h320v58H0z" />
      <path fill="#0f2348" d="M0 164c30-6 52-6 80 0s52 6 80 0 52-6 80 0 52 6 80 0v36H0Z" />
      <path fill="#0a1730" d="M152 176c10-20 30-30 58-31 34-1 58 10 72 34v21H146Z" />
      <path fill="#f4efe6" d="M199 70h22l8 78h-38Z" />
      <path fill="#e2574c" d="M197.3 88h25.4l1.900 18h-29.2ZM193.500 124h33l1.900 18h-36.800Z" />
      <path fill="#0a1730" d="M194 66h32v5h-32zM199 48h22v18h-22z" />
      <path fill="#ffe9a8" d="M202 51h16v13h-16z" />
      <path fill="#e2574c" d="M196 48c3-9 8-13 14-14 6 1 11 5 14 14Z" />
    </Picture>
  );
}

export function Peaks() {
  return (
    <Picture>
      <path fill="#f3b6c0" d="M0 0h320v200H0z" />
      <path fill="#f8d3cf" d="M0 66h320v134H0z" />
      <path fill="#b48bb5" d="M0 150 62 84l34 34 40-52 62 74 44-40 78 72v28H0Z" />
      <path fill="#6d5a95" d="M52 200 158 52l104 148Z" />
      <path fill="#8876ad" d="M158 52 262 200h-84l-14-60 14-32Z" />
      <path fill="#fff" d="m158 52 30 43-13-4-9 13-10-14-12 14-7-8-11 5Z" />
      <path fill="#4a3f72" d="M0 176c50-20 96-18 150-4s110 10 170-14v42H0Z" />
    </Picture>
  );
}
