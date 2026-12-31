import { type Control, type Meaning } from "../host/controls.ts";
import { type glyphArt } from "../pad/glyph-art.ts";
import { type GlyphName } from "../pad/glyphs.ts";
import { type IconName } from "../pad/icons.ts";
import { type LibraryItem } from "../shared/messages.ts";

/**
 * The overlays are React and Base UI, which is too much to load into every page. They live in a
 * bundle of their own that the service worker injects once a pad is in use. This is all the host
 * knows about them.
 */

export interface MenuEntry {
  id: string;
  label: string;
  icon?: IconName;
  detail?: string;
  /** Left and right change its value. Resolves to the new detail. */
  adjust?: (by: -1 | 1) => Promise<string | undefined>;
}

export interface MenuSpec {
  label: string;
  entries: MenuEntry[];
  /** Entries are choices, and this one is the current choice. */
  chosen?: string;
  onChoose: (id: string) => void;
  onClose: () => void;
}

export interface ControlsSpec {
  /** Where the user is, which decides what the buttons do. */
  title: string;
  /** Drawn side by side. */
  groups: Control[][];
  /** Draws a button as it is on the user's controller. */
  glyph: (name: GlyphName) => HTMLElement;
  onChoose: (meaning: Meaning) => void;
  onClose: () => void;
}

export interface LauncherGroup {
  title: string;
  items: LibraryItem[];
}

export interface LauncherSpec {
  isPermanent: boolean;
  load: (query: string) => Promise<LauncherGroup[]>;
  onItem: (item: LibraryItem) => void;
  onSubmit: (query: string) => void;
  /** The field was pressed, so a keyboard is wanted. */
  onType: () => void;
  onHighlight: (item: LibraryItem | null) => void;
  onClose: () => void;
}

export interface Overlay {
  close: () => void;
}

export interface LauncherOverlay extends Overlay {
  field: () => HTMLInputElement | null;
  /** Loads the lists again, after closing a tab from them. */
  refresh: () => void;
  /** Leaves room for the on-screen keyboard. */
  setTyping: (isTyping: boolean) => void;
}

export interface OverlayKit {
  /** Every family's button art, which is as big as the rest of the content script. */
  glyph: typeof glyphArt;
  menu: (container: HTMLElement, spec: MenuSpec) => Overlay;
  controls: (container: HTMLElement, spec: ControlsSpec) => Overlay;
  launcher: (container: HTMLElement, spec: LauncherSpec) => LauncherOverlay;
}

declare global {
  /** Set by the overlay bundle, in the extension's own world. */
  var handheldOverlays: OverlayKit | undefined;
}
