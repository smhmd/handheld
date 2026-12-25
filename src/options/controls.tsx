import { type ReactNode, useId } from "react";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 divide-y divide-zinc-800 rounded-xl bg-zinc-900 px-5">{children}</div>
    </section>
  );
}

interface RowProps {
  label: string;
  icon?: ReactNode;
  hint?: string | undefined;
  htmlFor?: string;
  children: ReactNode;
}

export function Row({ label, icon, hint, htmlFor, children }: RowProps) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-6 py-3">
      <label htmlFor={htmlFor} className="flex items-center gap-3">
        {icon}
        <span>
          <span className="block">{label}</span>
          {hint && <span className="block text-sm text-zinc-400">{hint}</span>}
        </span>
      </label>
      {children}
    </div>
  );
}

interface FieldProps<T> {
  label: string;
  icon?: ReactNode;
  hint?: string;
  value: T;
  onChange: (value: T) => void;
}

export function Toggle({ label, hint, value, onChange }: FieldProps<boolean>) {
  const id = useId();
  return (
    <Row label={label} hint={hint} htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="h-7 w-7 shrink-0 accent-blue-500"
        checked={value}
        onChange={(event) => onChange(event.target.checked)}
      />
    </Row>
  );
}

interface ChoiceProps<T extends string> extends FieldProps<T> {
  options: Record<T, string>;
}

export function Choice<T extends string>({
  label,
  icon,
  hint,
  value,
  options,
  onChange,
}: ChoiceProps<T>) {
  const id = useId();
  const isOption = (key: string): key is T => key in options;
  const keys = Object.keys(options).filter(isOption);
  return (
    <Row label={label} icon={icon} hint={hint} htmlFor={id}>
      <select
        id={id}
        className="h-11 min-w-52 rounded-lg bg-zinc-800 px-3"
        value={value}
        onChange={(event) => {
          const { value: next } = event.target;
          if (isOption(next)) {
            onChange(next);
          }
        }}
      >
        {keys.map((key) => (
          <option key={key} value={key}>
            {options[key]}
          </option>
        ))}
      </select>
    </Row>
  );
}

interface AmountProps extends FieldProps<number> {
  min: number;
  max: number;
}

export function Amount({ label, hint, value, min, max, onChange }: AmountProps) {
  const id = useId();
  return (
    <Row label={label} hint={hint} htmlFor={id}>
      <span className="flex items-center gap-3">
        <input
          id={id}
          type="range"
          className="h-11 w-52 accent-blue-500"
          min={min}
          max={max}
          step={0.01}
          value={value}
          onChange={(event) => onChange(event.target.valueAsNumber)}
        />
        <output htmlFor={id} className="w-12 text-right text-zinc-400 tabular-nums">
          {Math.round(value * 100)}%
        </output>
      </span>
    </Row>
  );
}
