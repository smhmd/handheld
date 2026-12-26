import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog } from "@base-ui/react/dialog";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";

import { shortAddress, toAddress } from "../shared/address.ts";
import { type LibraryItem } from "../shared/messages.ts";
import { Icon } from "./Icon.tsx";
import { type LauncherGroup, type LauncherOverlay, type LauncherSpec } from "./kit.ts";

export type LauncherControls = Omit<LauncherOverlay, "close">;

interface LauncherProps extends LauncherSpec {
  container: HTMLElement;
  controls: Ref<LauncherControls>;
}

export function Launcher({
  container,
  controls,
  isPermanent,
  load,
  onItem,
  onSubmit,
  onType,
  onHighlight,
  onClose,
}: LauncherProps) {
  const field = useRef<HTMLInputElement>(null);
  const highlighted = useRef<LibraryItem | null>(null);
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<LauncherGroup[]>([]);
  const [isTyping, setTyping] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    void load(query.trim()).then((loaded) => {
      if (isCurrent) {
        setGroups(loaded);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [load, query]);

  useImperativeHandle(controls, () => ({
    field: () => field.current,
    refresh: () => void load(query.trim()).then(setGroups),
    setTyping,
  }));

  const typed = query.trim();
  const address = toAddress(typed);
  return (
    <Dialog.Root
      open
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open && !isPermanent) {
          onClose();
        }
      }}
    >
      <Dialog.Portal container={container}>
        <Dialog.Popup
          className={isTyping ? "launcher typing" : "launcher"}
          aria-label="Search, tabs and bookmarks"
          initialFocus={field}
        >
          <Autocomplete.Root
            open
            inline
            loopFocus
            mode="none"
            filter={null}
            items={groups}
            value={query}
            onValueChange={(value, { reason }) => {
              // Choosing an item goes there. It does not fill in the field.
              if (reason !== "item-press") {
                setQuery(value);
              }
            }}
            itemToStringValue={(item: LibraryItem) => item.title}
            onItemHighlighted={(item: LibraryItem | undefined) => {
              highlighted.current = item ?? null;
              onHighlight(item ?? null);
            }}
          >
            <label className="field">
              <Icon name={address ? "address" : "search"} />
              <Autocomplete.Input
                ref={field}
                placeholder="Search or address"
                aria-label="Search or address"
                spellCheck={false}
                onClick={onType}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !highlighted.current && typed) {
                    event.preventDefault();
                    onSubmit(typed);
                  }
                }}
              />
            </label>
            <Autocomplete.List className="results">
              {(group: LauncherGroup) => (
                <Autocomplete.Group key={group.title} items={group.items}>
                  {group.title && (
                    <Autocomplete.GroupLabel className="group">
                      {group.title}
                    </Autocomplete.GroupLabel>
                  )}
                  <Autocomplete.Collection>
                    {(item: LibraryItem) => (
                      <Autocomplete.Item
                        key={`${item.kind} ${item.tabId ?? ""} ${item.url}`}
                        value={item}
                        className="item"
                        onClick={() => onItem(item)}
                      >
                        <SiteIcon item={item} />
                        <span className="label">{item.title || shortAddress(item.url)}</span>
                        <span className="detail">{shortAddress(item.url)}</span>
                      </Autocomplete.Item>
                    )}
                  </Autocomplete.Collection>
                </Autocomplete.Group>
              )}
            </Autocomplete.List>
          </Autocomplete.Root>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Chrome serves its own cached icon; Firefox falls back to the site's /favicon.ico. */
function SiteIcon({ item }: { item: LibraryItem }) {
  const isFirefox = chrome.runtime.getURL("").startsWith("moz-extension:");
  let src = "";
  if (isFirefox) {
    try {
      src = new URL("/favicon.ico", item.url).href;
    } catch {
      return null;
    }
  } else {
    const query = new URLSearchParams({ pageUrl: item.url, size: "32" }).toString();
    src = chrome.runtime.getURL(`/_favicon/?${query}`);
  }
  return (
    <img
      className="favicon"
      alt=""
      src={src}
      onError={(event) => {
        event.currentTarget.hidden = true;
      }}
    />
  );
}
