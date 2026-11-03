/**
 * Geometry of the member card icon row (senses + active effects beside the name).
 * Pure functions so the fit rule is unit-tested without a DOM.
 */

/** Icon tile size in px (senses and effects alike). */
export const ICON_SIZE = 28;
/** Gap between icon tiles in px. */
export const ICON_GAP = 4;
/** Gap between the name block and the icon row in px (TopRow `gap`). */
export const ROW_GAP = 10;
/** The name block keeps at least this many px of the row... */
export const NAME_MIN_WIDTH = 180;
/** ...or this share of the row, whichever is larger. */
export const NAME_SHARE = 0.35;
/** Slots assumed before the row has been measured (first paint only). */
export const DEFAULT_SLOTS = 10;

export interface IconItem {
  key: string;
  name: string;
  img: string;
}

/** Width reserved for the name block in a row of the given width. */
export function nameReserve(rowWidth: number): number {
  return Math.max(NAME_MIN_WIDTH, Math.round(rowWidth * NAME_SHARE));
}

/** How many icon tiles (including a possible "+N" button) fit beside the name. */
export function maxIconSlots(rowWidth: number): number {
  if (!(rowWidth > 0)) return DEFAULT_SLOTS;
  const available = rowWidth - nameReserve(rowWidth) - ROW_GAP;
  return Math.max(1, Math.floor((available + ICON_GAP) / (ICON_SIZE + ICON_GAP)));
}

/**
 * Items that fit in `slots`. When they overflow, the last slot becomes the "+N" button and the first
 * item (the vision icon) always stays visible.
 */
export function splitOverflow<T>(items: readonly T[], slots: number): { visible: T[]; hidden: T[] } {
  if (items.length <= slots) return { visible: [...items], hidden: [] };
  const visibleCount = Math.max(1, slots - 1);
  return { visible: items.slice(0, visibleCount), hidden: items.slice(visibleCount) };
}
