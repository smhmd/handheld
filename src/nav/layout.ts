import { type Rect } from "../shared/geometry.ts";

/**
 * What a page has to go to, and what holds what. Nothing in here says what is a row or a column:
 * where a press leads is asked about the boxes as they are at that moment. No DOM in here.
 */

/** A stop by its number, or something that holds several. */
export type Outline = number | Holder;

/** What holds several things. What is set here makes it more than a plain container. */
export interface Holder {
  members: Outline[];
  /** Which way it scrolls them. */
  scrolls?: "x" | "y" | undefined;
  /** Stays where it is while the page scrolls behind it. */
  stays?: boolean | undefined;
  /** Lies over the page beside what opened it, and hides what is under it. */
  isPanel?: boolean | undefined;
  /** What shows of it now, where that is not simply around its members: if it scrolls, or is a panel. */
  box?: (() => Rect) | undefined;
}

/** A stop or a holder, with its box. */
export interface Part {
  stop: number | null;
  members: Part[];
  parent: Part | null;
  rect: Rect;
  holder: Holder | null;
  /** The stop focus was last on in here. */
  last: Part | null;
  /** Whether all of it is on one line. */
  isLine: boolean;
}

export interface Leaf extends Part {
  stop: number;
}

export interface Layout {
  /** The page itself first, then whatever lies over it. */
  roots: Part[];
  /** The part of each stop. */
  leaves: Leaf[];
}

const NOWHERE: Rect = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };

export function unite(rects: readonly Rect[]): Rect {
  const all = { ...NOWHERE };
  for (const { left, top, right, bottom } of rects) {
    all.left = Math.min(all.left, left);
    all.top = Math.min(all.top, top);
    all.right = Math.max(all.right, right);
    all.bottom = Math.max(all.bottom, bottom);
  }
  return all;
}

export function layOut(outline: Holder): Layout {
  const roots: Part[] = [];
  const leaves: Leaf[] = [];
  const make = (from: Outline): Part | null => {
    if (typeof from === "number") {
      const leaf = {
        members: [],
        parent: null,
        rect: NOWHERE,
        holder: null,
        last: null,
        isLine: true,
      };
      return (leaves[from] = { ...leaf, stop: from });
    }
    const members = from.members.map(make).filter((member) => member !== null);
    const [only] = members;
    if (!only || (members.length === 1 && !from.scrolls && !from.stays && !from.isPanel)) {
      return only ?? null;
    }
    const part: Part = {
      stop: null,
      members,
      parent: null,
      rect: NOWHERE,
      holder: from,
      last: null,
      isLine: false,
    };
    for (const member of members) {
      member.parent = part;
    }
    if (from.stays || from.isPanel) {
      roots.push(part);
      return null;
    }
    return part;
  };
  const page = make(outline);
  const empty = {
    stop: null,
    members: [],
    parent: null,
    rect: NOWHERE,
    holder: null,
    last: null,
    isLine: true,
  };
  return { roots: [page ?? empty, ...roots], leaves };
}

/** Puts every part where it is now. */
export function place(layout: Layout, rectOf: (stop: number) => Rect): void {
  /** Answers with the lowest top and the highest bottom in there: on one line, they overlap. */
  const measure = (part: Part): { top: number; bottom: number } => {
    if (part.stop !== null) {
      return (part.rect = rectOf(part.stop));
    }
    const lines = part.members.map(measure);
    const line = {
      top: Math.max(...lines.map(({ top }) => top)),
      bottom: Math.min(...lines.map(({ bottom }) => bottom)),
    };
    part.isLine = line.top < line.bottom;
    part.rect = part.holder?.box?.() ?? unite(part.members.map(({ rect }) => rect));
    return line;
  };
  layout.roots.forEach(measure);
}

/** What a stop is an item of: the innermost thing around it with more than one line of stops. */
export function listOf(leaf: Leaf): Part | null {
  let around = leaf.parent;
  while (around?.isLine) {
    around = around.parent;
  }
  return around;
}

export function rootOf(part: Part): Part {
  let root = part;
  while (root.parent) {
    root = root.parent;
  }
  return root;
}

export function holds(outer: Part, inner: Part | null): boolean {
  for (let at = inner; at; at = at.parent) {
    if (at === outer) {
      return true;
    }
  }
  return false;
}

/** Notes where focus is, in everything around it. */
export function visit(part: Part): void {
  for (let at = part.parent; at; at = at.parent) {
    at.last = part;
  }
}
