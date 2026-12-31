import { useState } from "react";

import { requestSiteAccess } from "../controller/site-access.ts";
import { type Place } from "../shared/environment.ts";
import { ask } from "../shared/messages.ts";
import { Key, type Setup, Stage } from "./Stage.tsx";
import { buttonFor } from "./steps.ts";

interface ReadyProps extends Setup {
  place: Place;
  initialAccess: boolean;
  hasBeenUsed: boolean;
}

async function startBrowsing(withPad: boolean): Promise<void> {
  if (withPad) {
    location.assign(chrome.runtime.getURL("start.html"));
    return;
  }
  // The start page is empty without a controller, so this is the browser's own new tab.
  const tab = await chrome.tabs.getCurrent();
  await chrome.tabs.create({});
  if (tab?.id !== undefined) {
    await chrome.tabs.remove(tab.id);
  }
}

export function Ready({ settings, controller, place, initialAccess, hasBeenUsed }: ReadyProps) {
  const [hasAccess, setHasAccess] = useState(initialAccess);
  const menu = buttonFor(settings.taps, "menu", "menu");
  return (
    <Stage
      controller={controller}
      title="You're ready"
      why={
        <>
          <Key name={menu} controller={controller} /> and then Controls shows every button.
        </>
      }
      point={menu}
      isHero
      isPlain={!hasAccess}
    >
      {!hasAccess && (
        <div className="access">
          <h2 className="text-xl font-semibold">Let Handheld work on websites</h2>
          <p className="why">
            It needs your permission to move around a page. Nothing leaves your browser. This button
            needs a mouse or a touch.
          </p>
          <button
            type="button"
            className="action"
            onClick={() => void requestSiteAccess().then(setHasAccess)}
          >
            Allow websites
          </button>
        </div>
      )}
      <p className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          className="action primary"
          onClick={() => void startBrowsing(hasBeenUsed || controller.pad !== null)}
        >
          Start browsing
        </button>
        <button
          type="button"
          className="action"
          onClick={() => void ask("tab", { action: { type: "settings" } })}
        >
          Settings
        </button>
      </p>
      {place.browser === "firefox" && (
        <p className="why">
          {place.name} keeps extensions off its own pages, such as its settings and add-on store, so
          the controller does nothing there.
        </p>
      )}
    </Stage>
  );
}
