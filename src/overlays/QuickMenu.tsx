import { Menu } from "@base-ui/react/menu";
import { useLayoutEffect, useRef, useState } from "react";

import { Icon } from "./Icon.tsx";
import { type MenuEntry, type MenuSpec } from "./kit.ts";

interface QuickMenuProps extends MenuSpec {
  container: HTMLElement;
}

/** Grows out of the corner where the Menu prompt is. */
const corner = {
  getBoundingClientRect: () => new DOMRect(innerWidth - 10, innerHeight - 10, 0, 0),
};

export function QuickMenu({
  container,
  label,
  sections,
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
  const groups = sections.map(({ title, entries }) => (
    <Menu.Group key={title}>
      {title && <Menu.GroupLabel className="group">{title}</Menu.GroupLabel>}
      {entries.map((entry) =>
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
      )}
    </Menu.Group>
  ));
  return (
    <Menu.Root open loopFocus modal={false} onOpenChange={(open) => !open && onClose()}>
      <Menu.Portal container={container}>
        <Menu.Positioner anchor={corner} side="top" align="end" collisionPadding={10}>
          <Menu.Popup ref={popup} className="menu" aria-label={label}>
            {chosen === undefined ? (
              groups
            ) : (
              <Menu.RadioGroup value={chosen} onValueChange={(id: string) => onChoose(id)}>
                {groups}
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
          ‹
        </button>
      )}
      {detail && <span className="detail">{detail}</span>}
      {adjust && (
        <button type="button" tabIndex={-1} aria-label={`${label} up`} onClick={() => change(1)}>
          ›
        </button>
      )}
    </Menu.Item>
  );
}
