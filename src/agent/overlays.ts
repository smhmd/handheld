import { area, toRect } from "../shared/geometry.ts";
import { activeElement, closest, containsDeep, hit, isVisible, nameOf, queryAll } from "./dom.ts";
import { click } from "./pointer.ts";
import { pinnedAncestor } from "./scroll.ts";
import { pressKey } from "./text.ts";

const CLOSE =
  /^(close|dismiss|cancel|not now|no,? thanks|maybe later|skip|×|✕|✖|x|schließen|fermer|cerrar|إغلاق)\b|^[×✕✖]$/i;
const CLOSE_HINT = /(^|[\s_-])(close|dismiss)([\s_-]|$)/i;
const BANNERS =
  "#onetrust-banner-sdk, #CybotCookiebotDialog, #didomi-host, .fc-consent-root, #qc-cmp2-container, #usercentrics-root, [id^=sp_message_container], .cc-window, #truste-consent-track, [id*=cookie-banner i], [class*=cookie-banner i], [id*=cookie-consent i], [class*=cookie-consent i], [aria-label*=cookie i][role=dialog]";

function isShown(element: Element): boolean {
  return isVisible(element) && area(toRect(element.getBoundingClientRect())) > 2500;
}

/** The dialog that currently has the page's attention. Focus stays inside it. */
export function openModal(): Element | null {
  const native = queryAll("dialog:modal").at(-1);
  if (native) {
    return native;
  }
  const dialogs = queryAll("[aria-modal=true], [role=dialog], [role=alertdialog]").filter(isShown);
  return (
    dialogs.findLast((dialog) => {
      const { left, top, width, height } = dialog.getBoundingClientRect();
      const front = hit(left + width / 2, top + height / 2);
      const isFront = front !== null && containsDeep(dialog, front);
      return isFront && (dialog.getAttribute("aria-modal") === "true" || isPageCovered());
    }) ?? null
  );
}

/** Whether an overlay sits over the whole page, whatever it is made of. */
export function isPageCovered(): boolean {
  const points = [
    [0.04, 0.5],
    [0.96, 0.5],
    [0.5, 0.04],
    [0.5, 0.96],
  ] as const;
  const covers = points.map(([x, y]) => {
    const element = hit(innerWidth * x, innerHeight * y);
    return element && pinnedAncestor(element);
  });
  const [first] = covers;
  return Boolean(first) && covers.every((cover) => cover !== null && cover === first);
}

/** A list or menu the page has moved its focus into, with everything around it covered. */
export function openPopup(): Element | null {
  const active = activeElement();
  const popup = active && closest(active, "[role=listbox], [role=menu]");
  return popup && isPageCovered() ? popup : null;
}

export function consentBanner(): Element | null {
  return queryAll(BANNERS).find(isShown) ?? null;
}

function openMenu(): Element | null {
  return queryAll("[role=menu], [role=listbox]").find(isShown) ?? null;
}

function findClose(root: Element): Element | undefined {
  return queryAll("button, [role=button], a").find(
    (element) =>
      containsDeep(root, element) &&
      isVisible(element) &&
      (CLOSE.test(nameOf(element)) ||
        (nameOf(element).length < 2 &&
          CLOSE_HINT.test(`${element.getAttribute("class")} ${element.id}`))),
  );
}

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 160);
  });
}

/** Closes whatever is open on top of the page. False if nothing was, or it would not close. */
export async function dismiss(focused: Element | null): Promise<boolean> {
  const popovers = queryAll(":popover-open").filter((popover) => popover instanceof HTMLElement);
  const popover = popovers.findLast((element) => element.getAttribute("popover") !== "manual");
  if (popover) {
    popover.hidePopover();
    return true;
  }
  const open = openModal() ?? openMenu();
  const expanded = focused?.matches("[aria-expanded=true]") ? focused : null;
  if (!open && !expanded) {
    return false;
  }
  const target = document.activeElement ?? document.body;
  pressKey(target, "Escape", 27);
  if (open instanceof HTMLDialogElement && open.open) {
    open.requestClose();
  }
  await settle();
  if (open ? !isShown(open) : expanded?.getAttribute("aria-expanded") !== "true") {
    return true;
  }
  const close = open ? findClose(open) : expanded;
  if (!close) {
    return false;
  }
  const { left, top, width, height } = close.getBoundingClientRect();
  click(close, { x: left + width / 2, y: top + height / 2 });
  return true;
}
