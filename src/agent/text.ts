import { type TextOp, type TextState } from "../shared/messages.ts";
import { nameOf } from "./dom.ts";

const TYPED_INPUTS = new Set([
  "text",
  "search",
  "url",
  "email",
  "tel",
  "password",
  "number",
  "date",
  "time",
  "month",
  "week",
  "datetime-local",
]);

export type TextField = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

export function isTextField(element: Element | null): element is TextField {
  if (element instanceof HTMLInputElement) {
    return TYPED_INPUTS.has(element.type) && !element.readOnly && !element.disabled;
  }
  if (element instanceof HTMLTextAreaElement) {
    return !element.readOnly && !element.disabled;
  }
  return element instanceof HTMLElement && element.isContentEditable;
}

function isNative(field: TextField): field is HTMLInputElement | HTMLTextAreaElement {
  return field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement;
}

/** Email and number inputs do not expose a selection, so the caret counts as being at the end. */
function caretOf(field: TextField): number {
  if (isNative(field)) {
    return field.selectionStart ?? field.value.length;
  }
  const selection = getSelection();
  if (!selection?.rangeCount || !field.contains(selection.focusNode)) {
    return field.textContent?.length ?? 0;
  }
  const range = selection.getRangeAt(0).cloneRange();
  range.setStart(field, 0);
  return range.toString().length;
}

export function readField(field: TextField): TextState {
  const type = field instanceof HTMLInputElement ? field.type : "text";
  return {
    value: isNative(field) ? field.value : (field.textContent ?? ""),
    caret: caretOf(field),
    label: nameOf(field) === field.textContent ? "" : nameOf(field),
    multiline: !(field instanceof HTMLInputElement),
    secret: type === "password",
    layout: ["number", "tel", "date", "time", "month", "week", "datetime-local"].includes(type)
      ? "number"
      : "text",
  };
}

/** Focuses the field and puts the caret at the end, where a console keyboard starts. */
export function startEditing(field: TextField): void {
  field.focus({ preventScroll: true });
  if (isNative(field)) {
    try {
      field.setSelectionRange(field.value.length, field.value.length);
    } catch {
      // Not every input type has a selection.
    }
  } else if (caretOf(field) === 0) {
    getSelection()?.selectAllChildren(field);
    getSelection()?.collapseToEnd();
  }
}

function replaceAll(field: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  // Setting the value from this isolated world bypasses the property React puts on the element, so
  // React notices the change when the event arrives.
  field.value = value;
  field.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
}

function insert(field: TextField, text: string): void {
  // execCommand is deprecated but is the only way to edit with real, undoable input events, which
  // rich text editors depend on.
  if (document.execCommand("insertText", false, text) || !isNative(field)) {
    return;
  }
  replaceAll(field, field.value + text);
}

function backspace(field: TextField): void {
  if (document.execCommand("delete") || !isNative(field)) {
    return;
  }
  replaceAll(field, field.value.slice(0, -1));
}

export function pressKey(target: Element, key: string, keyCode: number, code = key): boolean {
  const init = {
    key,
    code,
    keyCode,
    which: keyCode,
    bubbles: true,
    cancelable: true,
    composed: true,
  };
  const proceed = target.dispatchEvent(new KeyboardEvent("keydown", init));
  target.dispatchEvent(new KeyboardEvent("keyup", init));
  return proceed;
}

function submit(field: TextField): void {
  if (!pressKey(field, "Enter", 13)) {
    return;
  }
  if (field instanceof HTMLInputElement) {
    field.dispatchEvent(new Event("change", { bubbles: true }));
    field.form?.requestSubmit();
  } else if (!document.execCommand("insertLineBreak")) {
    insert(field, "\n");
  }
}

function isFocused(field: TextField): boolean {
  const root = field.getRootNode();
  return (root instanceof ShadowRoot ? root : document).activeElement === field;
}

export function editField(field: TextField, op: TextOp): void {
  if (!isFocused(field) && op.type !== "blur") {
    startEditing(field);
  }
  switch (op.type) {
    case "insert":
      insert(field, op.text);
      break;
    case "backspace":
      backspace(field);
      break;
    case "caret":
      getSelection()?.modify("move", op.by < 0 ? "backward" : "forward", "character");
      break;
    case "submit":
      submit(field);
      break;
    case "blur":
      if (isNative(field)) {
        field.dispatchEvent(new Event("change", { bubbles: true }));
      }
      field.blur();
      break;
  }
}
