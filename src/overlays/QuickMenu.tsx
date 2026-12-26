import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { Icon } from "./Icon.tsx";
import { type MenuEntry, type MenuSpec } from "./kit.ts";

interface QuickMenuProps extends MenuSpec {
  container: HTMLElement;
}

export function QuickMenu({ label, entries, chosen, onChoose, onClose }: QuickMenuProps) {
  const initial = Math.max(
    0,
    chosen === undefined ? 0 : entries.findIndex((entry) => entry.id === chosen),
  );
  const [active, setActive] = useState(initial);
  const [details, setDetails] = useState<Record<string, string | undefined>>(() =>
    Object.fromEntries(entries.map((entry) => [entry.id, entry.detail])),
  );
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    itemRefs.current[active]?.focus();
  }, [active]);

  const adjustEntry = (entry: MenuEntry, by: -1 | 1) => {
    void entry.adjust?.(by).then((next) => {
      if (next !== undefined) {
        setDetails((prev) => ({ ...prev, [entry.id]: next }));
      }
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const count = entries.length;
    if (count === 0) {
      return;
    }
    const current = entries[active];
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((index) => (index + 1) % count);
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((index) => (index - 1 + count) % count);
        break;
      case "Home":
        event.preventDefault();
        setActive(0);
        break;
      case "End":
        event.preventDefault();
        setActive(count - 1);
        break;
      case "ArrowLeft":
      case "ArrowRight":
        if (current?.adjust) {
          event.preventDefault();
          adjustEntry(current, event.key === "ArrowLeft" ? -1 : 1);
        }
        break;
      case "Enter":
      case " ":
        if (current && !current.adjust) {
          event.preventDefault();
          onChoose(current.id);
        }
        break;
      case "Escape":
        event.preventDefault();
        onClose();
        break;
      default:
        break;
    }
  };

  return (
    <div className="menu-pos">
      <div className="menu" role="menu" aria-label={label} onKeyDown={onKeyDown}>
        {entries.map((entry, index) => {
          const isRadio = chosen !== undefined;
          const isChecked = isRadio && entry.id === chosen;
          const isHighlighted = index === active;
          const detail = details[entry.id];
          return (
            <div
              key={entry.id}
              ref={(node) => {
                itemRefs.current[index] = node;
              }}
              role={isRadio ? "menuitemradio" : "menuitem"}
              aria-checked={isRadio ? isChecked : undefined}
              tabIndex={isHighlighted ? 0 : -1}
              data-highlighted={isHighlighted ? "" : undefined}
              className="item"
              onMouseEnter={() => setActive(index)}
              onClick={() => {
                if (!entry.adjust) {
                  onChoose(entry.id);
                }
              }}
            >
              {!isRadio && entry.icon && <Icon name={entry.icon} />}
              <span className="label">{entry.label}</span>
              {isRadio ? (
                isChecked && <Icon name="check" />
              ) : (
                <>
                  {entry.adjust && (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`${entry.label} down`}
                      onClick={(event) => {
                        event.stopPropagation();
                        adjustEntry(entry, -1);
                      }}
                    >
                      <Icon name="left" />
                    </button>
                  )}
                  {detail && <span className="detail">{detail}</span>}
                  {entry.adjust && (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`${entry.label} up`}
                      onClick={(event) => {
                        event.stopPropagation();
                        adjustEntry(entry, 1);
                      }}
                    >
                      <Icon name="right" />
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
