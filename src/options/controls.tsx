import { Select } from "@base-ui/react/select";
import { Slider } from "@base-ui/react/slider";
import { Switch } from "@base-ui/react/switch";
import { type ReactNode, useId } from "react";

import { Icon } from "../overlays/Icon.tsx";

export const buttonStyle =
  "inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-raised px-3.5 active:scale-95";

interface RowProps {
  label: string;
  /** Only where the label alone leaves people guessing. */
  hint?: ReactNode;
  labelId?: string;
  children: ReactNode;
}

export function Row({ label, hint, labelId, children }: RowProps) {
  return (
    <div className="-mx-3 my-1.5 flex min-h-13 items-center justify-between gap-6 rounded-lg px-3 py-1">
      <span className="min-w-0">
        <span id={labelId}>{label}</span>
        {hint && <span className="mt-0.5 block text-sm leading-snug text-slate-400">{hint}</span>}
      </span>
      <span className="flex flex-none items-center gap-2">{children}</span>
    </div>
  );
}

interface FieldProps<T> {
  label: string;
  hint?: ReactNode;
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
        className="flex h-7 w-12 cursor-pointer rounded-full bg-raised p-1 data-[checked]:bg-accent"
      >
        <Switch.Thumb className="size-5 rounded-full bg-white transition-transform data-[checked]:translate-x-5" />
      </Switch.Root>
    </Row>
  );
}

export function Amount({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: FieldProps<number> & { min: number; max: number }) {
  const id = useId();
  return (
    <Row label={label} hint={hint} labelId={id}>
      <Slider.Root
        aria-labelledby={id}
        value={value}
        min={min}
        max={max}
        step={(max - min) / 20}
        onValueChange={onChange}
      >
        <Slider.Control className="flex h-10 w-48 cursor-pointer items-center max-sm:w-32">
          <Slider.Track className="h-1.5 w-full rounded-full bg-raised">
            <Slider.Indicator className="rounded-full bg-accent" />
            <Slider.Thumb className="size-5 rounded-full bg-white" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    </Row>
  );
}

interface PickerProps<T extends string> {
  label: string;
  /** Names it by the row's own text, which then counts as part of it. */
  labelId?: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
}

export function Picker<T extends string>({
  label,
  labelId,
  value,
  options,
  onChange,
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
      <Select.Trigger
        {...(labelId ? { "aria-labelledby": labelId } : { "aria-label": label })}
        className={`${buttonStyle} w-52 max-sm:w-32`}
      >
        <Select.Value className="flex-1 truncate text-left" />
        <Icon name="down" className="size-3.5" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-10">
          <Select.Popup className="max-h-(--available-height) w-(--anchor-width) overflow-auto rounded-lg bg-raised p-1 outline-0">
            {items.map((item) => (
              <Select.Item
                key={item.value}
                value={item.value}
                className="cursor-pointer rounded-md px-2.5 py-2 outline-0 data-[highlighted]:bg-white data-[highlighted]:text-slate-950"
              >
                <Select.ItemText>{item.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

export function Choice<T extends string>({
  hint,
  ...props
}: PickerProps<T> & { hint?: ReactNode }) {
  const id = useId();
  return (
    <Row label={props.label} hint={hint} labelId={id}>
      <Picker {...props} labelId={id} />
    </Row>
  );
}
