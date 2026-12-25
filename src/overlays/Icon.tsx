import { iconPaths, type IconName } from "../pad/icons.ts";

export function Icon({ name, className = "art" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {iconPaths(name).map(({ d, fill, stroke, "stroke-width": strokeWidth }) => (
        <path
          key={d}
          d={d}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
