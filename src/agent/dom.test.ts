import { expect, test } from "vite-plus/test";

import { adoptedStyleSheetsOf, attachStyle } from "./dom.ts";

function xrayShadowRoot(): ShadowRoot {
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  Object.defineProperty(root, "adoptedStyleSheets", {
    get() {
      throw new TypeError("Accessing from Xray wrapper is not supported.");
    },
    set() {
      throw new TypeError("Accessing from Xray wrapper is not supported.");
    },
  });
  return root;
}

test("falls back to a <style> element when adoptedStyleSheets throws", () => {
  const root = xrayShadowRoot();
  expect(adoptedStyleSheetsOf(root)).toEqual([]);

  const owned = attachStyle(root, ".ring { opacity: 1; }", true);
  const style = root.querySelector("style");
  expect(style?.textContent).toBe(".ring { opacity: 1; }");
  expect(style?.media).toBe("not all");

  owned.setDisabled(false);
  expect(style?.media).toBe("");

  owned.set(".ring { opacity: 0; }");
  expect(style?.textContent).toBe(".ring { opacity: 0; }");
});
