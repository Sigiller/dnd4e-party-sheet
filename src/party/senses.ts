import { type Dnd4eActorSenses, type Dnd4eConfigLabelEntry } from "../types/dnd4e.js";

/** `system.senses.basic` value for the default sight mode. */
export const BASIC_SIGHT_NORMAL = "nv";
/** `system.senses.basic` value for a blind actor; it has no `CONFIG.DND4E.senses` entry. */
export const BASIC_SIGHT_BLIND = "blind";

/** One sense on a member card: tooltip text plus a Foundry core icon. */
export interface SenseEntry {
  key: string;
  label: string;
  img: string;
}

/** Foundry core icons per dnd4e sense key; any other key gets SENSE_ICON_FALLBACK. */
export const SENSE_ICONS: Readonly<Record<string, string>> = {
  nv: "icons/svg/eye.svg",
  lv: "icons/svg/light.svg",
  dv: "icons/svg/light-off.svg",
  blind: "icons/svg/blind.svg",
  bs: "icons/svg/sound.svg",
  ts: "icons/svg/mole.svg",
  tr: "icons/svg/target.svg",
};
export const ALL_AROUND_ICON = "icons/svg/circle.svg";
export const SENSE_ICON_FALLBACK = "icons/svg/aura.svg";

function senseIcon(key: string): string {
  return SENSE_ICONS[key] ?? SENSE_ICON_FALLBACK;
}

function rangedLabel(text: string, range: number | null | undefined): string {
  const value = Number(range);
  return Number.isFinite(value) && value > 0 ? `${text} ${value}` : text;
}

/**
 * Senses for a member card, the basic sight mode always first.
 *
 * Since dnd4e 0.9.3 the mutually exclusive sight mode (normal / low-light / darkvision / blind) lives in
 * `senses.basic`. `senses.special` still carries every other sense, and the system keeps honouring a basic
 * sight key there as well (an active effect can grant "Darkvision 50" that way), so those entries are listed
 * too, with their range. A basic mode that `special` repeats is listed once, from the `special` entry so its
 * range is kept. Normal vision inside `special` is never listed.
 */
export function senseEntries(
  senses: Dnd4eActorSenses | undefined,
  config: Record<string, Dnd4eConfigLabelEntry>,
  localize: (key: string) => string
): SenseEntry[] {
  if (!senses) return [];
  const entries: SenseEntry[] = [];

  const basic = senses.basic ?? BASIC_SIGHT_NORMAL;
  const special = Object.entries(senses.special ?? {}).filter(
    ([key, sense]) => key !== BASIC_SIGHT_NORMAL && sense?.value && config[key]?.label
  );
  const repeatsBasic = special.some(([key]) => key === basic);

  if (basic === BASIC_SIGHT_BLIND) {
    entries.push({ key: basic, label: localize("DND4E.VisionBlind"), img: senseIcon(basic) });
  } else if (!repeatsBasic) {
    const label = config[basic]?.label;
    if (label) entries.push({ key: basic, label: localize(label), img: senseIcon(basic) });
  }

  const ordered = repeatsBasic
    ? [...special.filter(([key]) => key === basic), ...special.filter(([key]) => key !== basic)]
    : special;
  for (const [key, sense] of ordered) {
    const label = config[key]?.label;
    if (!label) continue;
    entries.push({ key, label: rangedLabel(localize(label), sense?.range), img: senseIcon(key) });
  }

  if (senses.allAround) {
    entries.push({ key: "allAround", label: localize("DND4E.SpecialSensesAA"), img: ALL_AROUND_ICON });
  }

  (senses.custom ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .forEach((text, index) => {
      entries.push({ key: `custom:${index}`, label: text, img: SENSE_ICON_FALLBACK });
    });

  return entries;
}

/** Tooltip texts of {@link senseEntries}, in the same order. */
export function senseLabels(
  senses: Dnd4eActorSenses | undefined,
  config: Record<string, Dnd4eConfigLabelEntry>,
  localize: (key: string) => string
): string[] {
  return senseEntries(senses, config, localize).map((entry) => entry.label);
}
