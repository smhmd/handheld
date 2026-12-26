import { adoptedStyleSheetsOf, allRoots, attachStyle, type OwnedSheet } from "./dom.ts";
import { HOVER_ATTRIBUTE } from "./pointer.ts";

/**
 * Scripts cannot trigger `:hover`, which many menus need to open. This copies the page's readable
 * `:hover` rules onto an attribute that Hover sets. The copies go in a sheet of our own: inserting
 * into the page's sheets would break CSS-in-JS libraries, which track rules by index.
 */

const MAX_RULES = 30_000;

function wrap(rule: CSSRule, css: string): string {
  let wrapped = css;
  for (let parent = rule.parentRule; parent; parent = parent.parentRule) {
    if (parent instanceof CSSMediaRule) {
      wrapped = `@media ${parent.conditionText}{${wrapped}}`;
    } else if (parent instanceof CSSSupportsRule) {
      wrapped = `@supports ${parent.conditionText}{${wrapped}}`;
    } else if (parent instanceof CSSLayerBlockRule && parent.name) {
      wrapped = `@layer ${parent.name}{${wrapped}}`;
    }
  }
  return wrapped;
}

/** Hover styles meant only for real mice still apply: the pad is standing in for one. */
export function mirrorHover(sheets: Iterable<CSSStyleSheet>): string {
  const copies: string[] = [];
  let seen = 0;
  const visit = (rules: CSSRuleList): void => {
    for (const rule of rules) {
      seen += 1;
      if (seen > MAX_RULES) {
        return;
      }
      if (rule instanceof CSSStyleRule && rule.selectorText.includes(":hover")) {
        const selector = rule.selectorText.replaceAll(":hover", `[${HOVER_ATTRIBUTE}]`);
        copies.push(wrap(rule, `${selector}{${rule.style.cssText}}`));
      } else if (
        rule instanceof CSSMediaRule ||
        rule instanceof CSSSupportsRule ||
        rule instanceof CSSLayerBlockRule
      ) {
        visit(rule.cssRules);
      }
    }
  };
  for (const sheet of sheets) {
    try {
      visit(sheet.cssRules);
    } catch {
      // A stylesheet from another origin cannot be read.
    }
  }
  return copies.join("\n");
}

const applied = new WeakMap<Document | ShadowRoot, { owned: OwnedSheet | null; count: number }>();

/** Cheap to call often: a root is only read again once it has gained or lost a stylesheet. */
export function refreshHoverStyles(): void {
  for (const root of allRoots()) {
    const own = applied.get(root);
    const ownSheet = own?.owned?.sheet() ?? null;
    const sheets = [...root.styleSheets, ...adoptedStyleSheetsOf(root)].filter(
      (sheet) => sheet !== ownSheet,
    );
    if (own?.count === sheets.length) {
      continue;
    }
    const css = mirrorHover(sheets);
    let owned = own?.owned ?? null;
    if (owned) {
      owned.set(css);
    } else if (css.length > 0) {
      owned = attachStyle(root, css);
    }
    applied.set(root, { owned, count: sheets.length });
  }
}
