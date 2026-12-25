import { Select } from "@base-ui/react/select";
import { Slider } from "@base-ui/react/slider";
import { Switch } from "@base-ui/react/switch";
import { type ReactNode, useId } from "react";

import { Icon } from "../overlays/Icon.tsx";

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      {title && <h2 className="mb-2 px-1 text-sm font-semibold text-slate-400">{title}</h2>}
      <div className="divide-y divide-white/5 rounded-2xl bg-panel px-5">{children}</div>
    </section>
  );
}

interface RowProps {
  label: ReactNode;
  hint?: ReactNode;
  labelId?: string;
  children?: ReactNode;
}

export function Row({ label, hint, labelId, children }: RowProps) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-6 py-3">
      <div className="min-w-0">
        <div id={labelId}>{label}</div>
        {hint && <div className="text-sm text-slate-400">{hint}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-3">{children}</div>
    </div>
  );
}

export const buttonStyle =
  "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-raised px-4 font-medium hover:bg-white/15 active:scale-95 disabled:opacity-40";

interface FieldProps<T> {
  label: string;
  hint?: string;
  value: T;
  onChange: (value: T) => void;
}

export function Toggle({ label, hint, value, onChange }: FieldProps<boolean>) {
  const id = useId();
  return (
    <Row label={label} hint={hint} labelId={id}>
      <Switch.Root
        aria-labelledby={id}
        checked={value}
        onCheckedChange={onChange}
        className="flex h-8 w-14 cursor-pointer rounded-full bg-raised p-1 transition-colors data-[checked]:bg-accent"
      >
        <Switch.Thumb className="size-6 rounded-full bg-white transition-transform data-[checked]:translate-x-6" />
      </Switch.Root>
    </Row>
  );
}

interface AmountProps extends FieldProps<number> {
  min: number;
  max: number;
  /** What the ends mean, such as "Slow" and "Fast". */
  ends: [string, string];
}

export function Amount({ label, hint, value, min, max, ends, onChange }: AmountProps) {
  const id = useId();
  return (
    <Row label={label} hint={hint} labelId={id}>
      <span className="text-xs text-slate-400">{ends[0]}</span>
      <Slider.Root
        aria-labelledby={id}
        value={value}
        min={min}
        max={max}
        step={(max - min) / 20}
        onValueChange={onChange}
      >
        <Slider.Control className="flex h-11 w-44 cursor-pointer items-center">
          <Slider.Track className="h-2 w-full rounded-full bg-raised">
            <Slider.Indicator className="rounded-full bg-accent" />
            <Slider.Thumb className="size-6 rounded-full bg-white shadow-md" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <span className="text-xs text-slate-400">{ends[1]}</span>
    </Row>
  );
}

interface PickerProps<T extends string> {
  labelledBy: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
  className?: string;
}

export function Picker<T extends string>({
  labelledBy,
  value,
  options,
  onChange,
  className = "w-56",
}: PickerProps<T>) {
  const isOption = (key: string): key is T => key in options;
  const items = Object.keys(options)
    .filter(isOption)
    .map((key) => ({ value: key, label: options[key] }));
  return (
    <Select.Root
      items={items}
      value={value}
      onValueChange={(next) => {
        if (next !== null) {
          onChange(next);
        }
      }}
    >
      <Select.Trigger aria-labelledby={labelledBy} className={`${buttonStyle} ${className}`}>
        <Select.Value className="flex-1 truncate text-left" />
        <Select.Icon className="text-slate-400">
          <Icon name="more" className="size-3.5" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-10">
          <Select.Popup className="max-h-(--available-height) overflow-auto rounded-2xl bg-raised p-1.5 shadow-2xl outline-0">
            {items.map((item) => (
              <Select.Item
                key={item.value}
                value={item.value}
                className="flex min-w-52 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-2.5 outline-0 data-[highlighted]:bg-white data-[highlighted]:text-slate-950"
              >
                <Select.ItemText>{item.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <Icon name="check" className="size-4" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

export function Choice<T extends string>({
  label,
  hint,
  value,
  options,
  onChange,
}: FieldProps<T> & { options: Record<T, string> }) {
  const id = useId();
  return (
    <Row label={label} hint={hint} labelId={id}>
      <Picker labelledBy={id} value={value} options={options} onChange={onChange} />
    </Row>
  );
}
