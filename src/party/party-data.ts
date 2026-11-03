import { MODULE_ID, TRAINING_TRAINED } from "../constants.js";
import { getPartyMembers } from "./party-members.js";
import { type SenseEntry, senseEntries } from "./senses.js";
import { isHiddenEffectName } from "./effect-visibility.js";
import {
  type EffectLabels,
  type EffectLookupTable,
  type EffectSummary,
  effectTooltipHtml,
} from "./effect-tooltip.js";
import { currencyToGp } from "./wealth.js";
import {
  getDnd4eEffectExtras,
  getDnd4eEffectSystem,
  getDnd4eSystem,
  readActorLevel,
  readItemDescription,
  requireActorId,
} from "../types/dnd4e.js";
import { localize } from "../i18n.js";

export interface PartySkillCompact {
  key: string;
  label: string;
  bonus: number;
  owners: string[];
}

export interface PartySkillDetailed {
  key: string;
  label: string;
  byMember: { memberId: string; memberName: string; bonus: number }[];
}

export interface LanguageEntry {
  key: string;
  label: string;
  owners: string[];
}

export interface MemberSummary {
  id: string;
  name: string;
  img: string;
  hp: { value: number; max: number };
  surges: { value: number; max: number };
  subtitle: string;
  defences: { ac: number; fort: number; ref: number; wil: number };
  /** Basic sight mode first, then other senses; each with tooltip text and a core icon. */
  senses: SenseEntry[];
  /** Active effects with the tooltip HTML built by effect-tooltip.ts. */
  effects: EffectTile[];
  trainedSkills: { key: string; label: string; total: number }[];
  gp: number;
  load: { value: number; max: number };
}

export interface PartySnapshot {
  partyLevel: number;
  members: MemberSummary[];
  skillsCompact: PartySkillCompact[];
  skillsDetailed: PartySkillDetailed[];
  languages: { spoken: LanguageEntry[]; script: LanguageEntry[] };
}

function detailsLine(actor: Actor.Implementation): string {
  const d = getDnd4eSystem(actor).details;
  if (!d) return "";
  const parts = [d.race, d.class, d.paragon, d.epic].filter((p) => p && String(p).trim());
  return parts.join(" / ");
}

function getSenseEntries(actor: Actor.Implementation): SenseEntry[] {
  return senseEntries(getDnd4eSystem(actor).senses, CONFIG.DND4E.senses ?? {}, localize);
}

export interface EffectTile {
  name: string;
  img: string;
  tooltip: string;
}

const EFFECT_LOOKUP_TABLES: Record<EffectLookupTable, () => Record<string, unknown> | undefined> = {
  def: () => CONFIG.DND4E.def,
  skills: () => CONFIG.DND4E.skills,
  abilities: () => CONFIG.DND4E.abilities,
  modifiers: () => CONFIG.DND4E.modifiers,
  damageTypes: () => CONFIG.DND4E.damageTypes,
  senses: () => CONFIG.DND4E.senses,
  movement: () => CONFIG.DND4E.movementTypes,
};

function effectLabels(): EffectLabels {
  return {
    text: (id) => localize(`${MODULE_ID}.sheet.members.effectTooltip.${id}`),
    lookup: (table, id) => {
      const entry = EFFECT_LOOKUP_TABLES[table]()?.[id];
      const label = typeof entry === "string" ? entry : (entry as { label?: string } | undefined)?.label;
      return label ? localize(label) : undefined;
    },
  };
}

interface RollStatics {
  replaceFormulaData(formula: string, data: object, options?: { missing?: string; warn?: boolean }): string;
  safeEval(expression: string): unknown;
}

const PLAIN_NUMBER = /^[-+]?\d+(?:\.\d+)?$/;

/** A change value with the actor's roll data applied, as the system does when it applies the effect. */
function evaluateChangeValue(value: string, rollData: object): number | null {
  const raw = value.trim();
  if (!raw) return null;
  if (PLAIN_NUMBER.test(raw)) return Number(raw);
  try {
    const roll = foundry.dice.Roll as unknown as RollStatics;
    const result = roll.safeEval(roll.replaceFormulaData(raw, rollData, { missing: "0", warn: false }));
    return typeof result === "number" && Number.isFinite(result) ? result : null;
  } catch {
    return null;
  }
}

/** The item an effect comes from: its parent when it is item-owned, else the document its origin names. */
function effectSourceItem(effect: ActiveEffect.Implementation): Item.Implementation | null {
  const parent = effect.parent as { documentName?: string } | null;
  if (parent?.documentName === "Item") return effect.parent as unknown as Item.Implementation;
  if (!effect.origin) return null;
  try {
    const utils = foundry.utils as unknown as { fromUuidSync?: (uuid: string) => unknown };
    const doc = utils.fromUuidSync?.(effect.origin) as { documentName?: string } | null | undefined;
    return doc?.documentName === "Item" ? (doc as unknown as Item.Implementation) : null;
  } catch {
    return null;
  }
}

function summarizeEffect(effect: ActiveEffect.Implementation, rollData: object, labels: EffectLabels): EffectTile {
  const system = getDnd4eEffectSystem(effect);
  const extras = getDnd4eEffectExtras(effect);
  const source = effectSourceItem(effect);

  const summary: EffectSummary = {
    name: effect.name,
    disabled: Boolean(effect.disabled),
    description: effect.description || "",
    sourceName: source?.name ?? "",
    sourceDescription: source ? readItemDescription(source) : "",
    changes: effect.changes.map((change) => {
      const value = String(change.value ?? "");
      return { key: change.key, mode: Number(change.mode), value, evaluated: evaluateChangeValue(value, rollData) };
    }),
    dots: (system.dots ?? []).map((dot) => ({
      amount: String(dot.amount ?? ""),
      types: Array.from(dot.types ?? []).map((type) => labels.lookup("damageTypes", type) ?? type),
    })),
    duration: system.durationType ? (extras.duration?.label ?? "") : "",
    keywords: extras.keywords?.string ?? "",
  };

  return {
    name: effect.name,
    img: effect.img || "icons/svg/aura.svg",
    tooltip: effectTooltipHtml(summary, labels),
  };
}

function collectEffects(actor: Actor.Implementation): EffectTile[] {
  const labels = effectLabels();
  const rollData = actor.getRollData() as object;
  return Array.from(actor.allApplicableEffects())
    .filter((effect) => !isHiddenEffectName(effect.name))
    .map((effect) => summarizeEffect(effect, rollData, labels));
}

function buildMember(actor: Actor.Implementation, effects: EffectTile[]): MemberSummary {
  const sys = getDnd4eSystem(actor);
  const attrs = sys.attributes as { hp?: { value: number; max: number } } | undefined;
  const details = sys.details as { surges?: { value: number; max: number } } | undefined;
  const defences = sys.defences as Record<string, { value: number }> | undefined;
  const enc = sys.encumbrance as { value: number; max: number } | undefined;
  const skills = sys.skills as Record<string, { label?: string; total?: number; training?: number }> | undefined;

  const trainedSkills: MemberSummary["trainedSkills"] = [];
  if (skills) {
    for (const [key, sk] of Object.entries(skills)) {
      if ((sk.training ?? 0) < TRAINING_TRAINED) continue;
      const skillLabel = CONFIG.DND4E.skills[key]?.label;
      const label = sk.label ?? (skillLabel ? localize(skillLabel) : key);
      trainedSkills.push({ key, label, total: Number(sk.total) || 0 });
    }
    trainedSkills.sort((a, b) => a.label.localeCompare(b.label));
  }

  return {
    id: requireActorId(actor),
    name: actor.name,
    img: String(actor.img ?? ""),
    hp: {
      value: attrs?.hp?.value ?? 0,
      max: attrs?.hp?.max ?? 0,
    },
    surges: {
      value: details?.surges?.value ?? 0,
      max: details?.surges?.max ?? 0,
    },
    subtitle: detailsLine(actor),
    defences: {
      ac: defences?.ac?.value ?? 0,
      fort: defences?.fort?.value ?? 0,
      ref: defences?.ref?.value ?? 0,
      wil: defences?.wil?.value ?? 0,
    },
    senses: getSenseEntries(actor),
    effects,
    trainedSkills,
    gp: currencyToGp(sys.currency ?? {}),
    load: { value: enc?.value ?? 0, max: enc?.max ?? 0 },
  };
}

interface LanguageTrait {
  value?: Iterable<string> | string[] | string;
  custom?: string;
}

function languageTraitKeys(trait: LanguageTrait | undefined): string[] {
  if (!trait?.value) return [];
  const raw = trait.value;
  if (raw instanceof Set) return [...raw].map(String);
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === "string") return [raw];
  return [...raw];
}

function languageTraitCustom(trait: LanguageTrait | undefined): string[] {
  const text = trait?.custom?.trim();
  if (!text) return [];
  return text
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
}

function collectLanguages(
  actors: Actor.Implementation[],
  kind: "spoken" | "script"
): LanguageEntry[] {
  const config = kind === "spoken" ? CONFIG.DND4E.spoken : CONFIG.DND4E.script;
  const map = new Map<string, { label: string; owners: Set<string> }>();

  const add = (mapKey: string, label: string, owner: string) => {
    let entry = map.get(mapKey);
    if (!entry) {
      entry = { label, owners: new Set() };
      map.set(mapKey, entry);
    }
    entry.owners.add(owner);
  };

  for (const actor of actors) {
    const lang = getDnd4eSystem(actor).languages;
    const trait = lang?.[kind];
    if (!trait) continue;

    for (const key of languageTraitKeys(trait)) {
      const label = config[key] ? localize(config[key]) : key;
      add(key, label, actor.name);
    }

    for (const customLabel of languageTraitCustom(trait)) {
      const mapKey = `custom:${customLabel.toLowerCase()}`;
      add(mapKey, customLabel, actor.name);
    }
  }

  return [...map.entries()]
    .map(([key, { label, owners }]) => {
      const ownerList = [...owners].sort();
      const count = ownerList.length;
      return {
        key,
        label: count > 1 ? `${label} (${count})` : label,
        owners: ownerList,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
}

function buildSkills(actors: Actor.Implementation[]): {
  compact: PartySkillCompact[];
  detailed: PartySkillDetailed[];
} {
  const skillKeys = new Set<string>();
  for (const actor of actors) {
    const skills = getDnd4eSystem(actor).skills;
    if (skills) Object.keys(skills).forEach((k) => skillKeys.add(k));
  }

  const compact: PartySkillCompact[] = [];
  const detailed: PartySkillDetailed[] = [];

  for (const key of [...skillKeys].sort()) {
    const entries: { memberId: string; memberName: string; bonus: number }[] = [];
    let maxBonus = -Infinity;
    const configLabel = CONFIG.DND4E.skills[key]?.label;

    for (const actor of actors) {
      const sk = getDnd4eSystem(actor).skills?.[key];
      const bonus = Number(sk?.total) || 0;
      entries.push({ memberId: requireActorId(actor), memberName: actor.name, bonus });
      if (bonus > maxBonus) maxBonus = bonus;
    }

    const sample = actors
      .map((a) => getDnd4eSystem(a).skills?.[key]?.label)
      .find(Boolean);
    const label = sample
      ? localize(sample)
      : configLabel
        ? localize(configLabel)
        : key;

    const owners = entries.filter((e) => e.bonus === maxBonus).map((e) => e.memberName);
    compact.push({ key, label, bonus: maxBonus, owners });
    detailed.push({ key, label, byMember: entries });
  }

  compact.sort((a, b) => a.label.localeCompare(b.label));
  detailed.sort((a, b) => a.label.localeCompare(b.label));

  return { compact, detailed };
}

export async function buildPartySnapshot(partyFolderId: string): Promise<PartySnapshot> {
  const actors = getPartyMembers(partyFolderId);
  const members: MemberSummary[] = [];

  for (const actor of actors) {
    members.push(buildMember(actor, collectEffects(actor)));
  }

  const levels = actors.map((a) => readActorLevel(a));
  const partyLevel =
    levels.length > 0
      ? Math.floor(levels.reduce((s, l) => s + l, 0) / levels.length)
      : 0;

  const { compact, detailed } = buildSkills(actors);

  return {
    partyLevel,
    members,
    skillsCompact: compact,
    skillsDetailed: detailed,
    languages: {
      spoken: collectLanguages(actors, "spoken"),
      script: collectLanguages(actors, "script"),
    },
  };
}
