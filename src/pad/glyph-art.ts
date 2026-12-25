import { GLYPH_SPRITES, type SvgNode } from "./glyph-sprites.ts";
import { type GlyphName, glyphLabel, type PadFamily, physicalButton } from "./glyphs.ts";

/** Draws buttons from the platform SVG sprites node-by-node so strict CSP/Trusted Types pages work. */

const SVG_NS = "http://www.w3.org/2000/svg";

function buildNode(node: SvgNode): Node {
  if (typeof node === "string") {
    return document.createTextNode(node);
  }
  const element = document.createElementNS(SVG_NS, node.tag);
  for (const [name, value] of Object.entries(node.attrs)) {
    element.setAttribute(name, value);
  }
  if (node.children) {
    for (const child of node.children) {
      element.append(buildNode(child));
    }
  }
  return element;
}

function collectUsedIds(nodes: readonly SvgNode[], ids: Set<string>): void {
  for (const node of nodes) {
    if (typeof node === "string") {
      continue;
    }
    for (const value of Object.values(node.attrs)) {
      const match = /^url\(#([^)]+)\)$/.exec(value);
      if (match?.[1]) {
        ids.add(match[1]);
      }
    }
    if (node.children) {
      collectUsedIds(node.children, ids);
    }
  }
}

export function glyphArt(name: GlyphName, family: PadFamily, swapped: boolean): SVGElement {
  const physical = physicalButton(name, swapped);
  const label = glyphLabel(name, family, swapped);
  const sprite = GLYPH_SPRITES[family];
  const symbol = sprite.symbols[physical];

  const root = document.createElementNS(SVG_NS, "svg");
  root.setAttribute("viewBox", symbol.viewBox);
  root.setAttribute("class", "glyph");
  root.setAttribute("role", "img");
  root.setAttribute("aria-label", label);
  root.setAttribute("style", `aspect-ratio: ${symbol.width} / ${symbol.height}`);

  if (sprite.defs.length > 0) {
    const usedIds = new Set<string>();
    collectUsedIds(symbol.children, usedIds);
    if (usedIds.size > 0) {
      const defs = document.createElementNS(SVG_NS, "defs");
      for (const def of sprite.defs) {
        if (typeof def !== "string" && def.attrs["id"] && usedIds.has(def.attrs["id"])) {
          defs.append(buildNode(def));
        }
      }
      if (defs.childElementCount > 0) {
        root.append(defs);
      }
    }
  }

  for (const child of symbol.children) {
    root.append(buildNode(child));
  }
  return root;
}
