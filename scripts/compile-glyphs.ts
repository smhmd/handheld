import fs from "node:fs";
import path from "node:path";

/**
 * Compiles the hand-authored SVG sprite sheets in `src/pad/sprites/*.svg` into a
 * Trusted-Types-safe TypeScript data module (`src/pad/glyph-sprites.ts`) so the
 * content script can render crisp vector glyphs node-by-node without innerHTML.
 */

type SvgNode =
  | string
  | {
      tag: string;
      attrs: Record<string, string>;
      children?: SvgNode[];
    };

interface CompiledSymbol {
  viewBox: string;
  width: number;
  height: number;
  children: SvgNode[];
}

interface CompiledSprite {
  defs: SvgNode[];
  symbols: Record<string, CompiledSymbol>;
}

const SPRITES_DIR = path.resolve("src/pad/sprites");
const OUT_FILE = path.resolve("src/pad/glyph-sprites.ts");
const FAMILIES = ["xbox", "playstation", "nintendo", "steamdeck"] as const;

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"/g;
  for (const match of raw.matchAll(attrRe)) {
    const key = match[1];
    const value = match[2];
    if (key !== undefined && value !== undefined) {
      attrs[key] = value;
    }
  }
  return attrs;
}

function parseXml(source: string): SvgNode[] {
  const cleaned = source.replace(/<!--[\s\S]*?-->/g, "");
  const root: { children: SvgNode[] } = { children: [] };
  const stack: { tag: string; children: SvgNode[] }[] = [
    { tag: "__root__", children: root.children },
  ];
  const tokenRe = /<\/?([a-zA-Z_:][\w:.-]*)([^>]*?)(\/?)>/g;
  let lastIndex = 0;

  for (const match of cleaned.matchAll(tokenRe)) {
    const index = match.index ?? 0;
    const text = cleaned.slice(lastIndex, index).trim();
    if (text.length > 0) {
      stack[stack.length - 1]?.children.push(text);
    }
    lastIndex = index + match[0].length;

    const full = match[0];
    const tag = match[1] ?? "";
    const rawAttrs = match[2] ?? "";
    const selfClosing = match[3] === "/";

    if (full.startsWith("</")) {
      stack.pop();
      continue;
    }

    const node: { tag: string; attrs: Record<string, string>; children?: SvgNode[] } = {
      tag,
      attrs: parseAttrs(rawAttrs),
    };
    stack[stack.length - 1]?.children.push(node);

    if (!selfClosing) {
      node.children = [];
      stack.push({ tag, children: node.children });
    }
  }

  return root.children;
}

function pruneEmpty(nodes: SvgNode[]): SvgNode[] {
  return nodes.map((node) => {
    if (typeof node === "string") {
      return node;
    }
    if (node.children && node.children.length > 0) {
      return { tag: node.tag, attrs: node.attrs, children: pruneEmpty(node.children) };
    }
    return { tag: node.tag, attrs: node.attrs };
  });
}

function compileFamily(family: string): CompiledSprite {
  const filePath = path.join(SPRITES_DIR, `${family}.svg`);
  const source = fs.readFileSync(filePath, "utf8");
  const parsed = parseXml(source);
  const svgRoot = parsed.find(
    (n): n is Exclude<SvgNode, string> => typeof n !== "string" && n.tag === "svg",
  );
  if (!svgRoot || !svgRoot.children) {
    throw new Error(`Missing <svg> root in ${filePath}`);
  }

  let defs: SvgNode[] = [];
  const symbols: Record<string, CompiledSymbol> = {};

  for (const child of svgRoot.children) {
    if (typeof child === "string") {
      continue;
    }
    if (child.tag === "defs" && child.children) {
      defs = pruneEmpty(child.children);
    } else if (child.tag === "symbol") {
      const id = child.attrs["id"];
      const viewBox = child.attrs["viewBox"] ?? "0 0 36 36";
      if (!id) {
        continue;
      }
      const prefix = `${family}-`;
      const glyphName = id.startsWith(prefix) ? id.slice(prefix.length) : id;
      const parts = viewBox.split(/\s+/).map(Number);
      const width = parts[2] ?? 36;
      const height = parts[3] ?? 36;
      symbols[glyphName] = {
        viewBox,
        width,
        height,
        children: pruneEmpty(child.children ?? []),
      };
    }
  }

  return { defs, symbols };
}

const compiled: Record<string, CompiledSprite> = {};
for (const family of FAMILIES) {
  compiled[family] = compileFamily(family);
}

const output = `// Generated from src/pad/sprites/*.svg by scripts/compile-glyphs.ts — do not edit by hand.
import { type GlyphName, type PadFamily } from "./glyphs.ts";

export type SvgNode =
  | string
  | {
      readonly tag: string;
      readonly attrs: Readonly<Record<string, string>>;
      readonly children?: readonly SvgNode[];
    };

export interface GlyphSymbol {
  readonly viewBox: string;
  readonly width: number;
  readonly height: number;
  readonly children: readonly SvgNode[];
}

export interface FamilySprite {
  readonly defs: readonly SvgNode[];
  readonly symbols: Readonly<Record<GlyphName, GlyphSymbol>>;
}

export const GLYPH_SPRITES: Readonly<Record<PadFamily, FamilySprite>> = ${JSON.stringify(compiled, null, 2)};
`;

fs.writeFileSync(OUT_FILE, output);
console.log(
  `Compiled ${FAMILIES.length} platform sprites -> ${path.relative(process.cwd(), OUT_FILE)}`,
);
