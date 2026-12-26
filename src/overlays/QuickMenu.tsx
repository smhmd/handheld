import { Menu } from "@base-ui/react/menu";
import { useLayoutEffect, useRef, useState } from "react";

import { Icon } from "./Icon.tsx";
import { type MenuEntry, type MenuSpec } from "./kit.ts";

interface QuickMenuProps extends MenuSpec {
  container: HTMLElement;
}

/** In the corner where the Menu prompt is. Placing it by measuring made it jump on scrolled pages. */
const CORNER = { position: "fixed", inset: "auto 10px 10px auto", transform: "none" } as const;

export function QuickMenu({
  container,
  label,
  entries,
  chosen,
  onChoose,
  onClose,
}: QuickMenuProps) {
  const popup = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Start on something, so the first press already moves.
    const frame = requestAnimationFrame(() => {
      const first = popup.current?.querySelector<HTMLElement>(
        "[aria-checked=true], [role^=menuitem]",
      );
      const current = popup.current?.querySelector<HTMLElement>("[aria-checked=true]") ?? first;
      current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const items = entries.map((entry) =>
    chosen === undefined ? (
      <Entry key={entry.id} entry={entry} onChoose={onChoose} />
    ) : (
      <Menu.RadioItem key={entry.id} value={entry.id} className="item" closeOnClick>
        <span className="label">{entry.label}</span>
        <Menu.RadioItemIndicator>
          <Icon name="check" />
        </Menu.RadioItemIndicator>
      </Menu.RadioItem>
    ),
  );
  return (
    <Menu.Root
      open
      loopFocus
      modal={false}
      onOpenChange={(open, { reason }) => {
        if (!open && reason === "escape-key") {
          onClose();
        }
      }}
    >
      <Menu.Portal container={container}>
        <Menu.Positioner anchor={container} className="menu-pos" style={CORNER}>
          <Menu.Popup ref={popup} className="menu" aria-label={label}>
            {chosen === undefined ? (
              items
            ) : (
              <Menu.RadioGroup value={chosen} onValueChange={(id: string) => onChoose(id)}>
                {items}
              </Menu.RadioGroup>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function Entry({ entry, onChoose }: { entry: MenuEntry; onChoose: (id: string) => void }) {
  const { id, label, icon, adjust } = entry;
  const [detail, setDetail] = useState(entry.detail);
  const change = (by: -1 | 1) => void adjust?.(by).then(setDetail);
  return (
    <Menu.Item
      className="item"
      closeOnClick={!adjust}
      onClick={() => {
        if (!adjust) {
          onChoose(id);
        }
      }}
      onKeyDown={(event) => {
        if (adjust && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
          event.preventDefault();
          event.stopPropagation();
          change(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      {icon && <Icon name={icon} />}
      <span className="label">{label}</span>
      {adjust && (
        <button type="button" tabIndex={-1} aria-label={`${label} down`} onClick={() => change(-1)}>
          <Icon name="left" />
        </button>
      )}
      {detail && <span className="detail">{detail}</span>}
      {adjust && (
        <button type="button" tabIndex={-1} aria-label={`${label} up`} onClick={() => change(1)}>
          <Icon name="right" />
        </button>
      )}
    </Menu.Item>
  );
}
