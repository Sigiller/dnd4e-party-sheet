/**
 * Tooltip content for an active effect on a member card: the effect's own description, else its source item's
 * description, else a human-readable list of what the effect changes. Pure functions; party-data.ts feeds them
 * document data and localized labels.
 */

/** Core ActiveEffect change modes (CONST.ACTIVE_EFFECT_MODES). */
export const EFFECT_MODE = { CUSTOM: 0, MULTIPLY: 1, ADD: 2, DOWNGRADE: 3, UPGRADE: 4, OVERRIDE: 5 } as const;

/** Longest description excerpt shown, in characters of plain text. */
export const DESCRIPTION_EXCERPT_CHARS = 600;

/** Fixed words of the tooltip; the module's own language file supplies them. */
export type EffectTextId =
  | "hp"
  | "hpStarting"
  | "hpPerLevel"
  | "initiative"
  | "healingSurges"
  | "surgeValue"
  | "savingThrows"
  | "deathSaves"
  | "encumbrance"
  | "resist"
  | "vulnerable"
  | "range"
  | "damage"
  | "attack"
  | "allPowers"
  | "rangedBasic"
  | "meleeBasic"
  | "ongoing"
  | "source"
  | "duration"
  | "disabled"
  | "atLeast"
  | "atMost"
  | "bonusFeat"
  | "bonusItem"
  | "bonusRace"
  | "bonusPower"
  | "bonusEnhancement"
  | "bonusUntyped";

/** dnd4e config tables that name the things a change key points at. */
export type EffectLookupTable = "def" | "skills" | "abilities" | "modifiers" | "damageTypes" | "senses" | "movement";

export interface EffectLabels {
  text: (id: EffectTextId) => string;
  /** Localized name of `id` in `table`, or undefined when the table does not know it. */
  lookup: (table: EffectLookupTable, id: string) => string | undefined;
}

export interface ChangeSummary {
  key: string;
  mode: number;
  value: string;
  /** The value with the actor's roll data applied, when it evaluates to a number. */
  evaluated: number | null;
}

export interface DotSummary {
  amount: string;
  /** Localized damage type names. */
  types: string[];
}

export interface EffectSummary {
  name: string;
  disabled: boolean;
  /** The effect's own description (HTML, may be empty). */
  description: string;
  /** Name of the item the effect comes from, or "" when it has none. */
  sourceName: string;
  /** That item's description (HTML, may be empty). */
  sourceDescription: string;
  changes: ChangeSummary[];
  dots: DotSummary[];
  /** Localized duration, or "" for a permanent effect. */
  duration: string;
  keywords: string;
}

const BONUS_KINDS: Readonly<Record<string, EffectTextId>> = {
  feat: "bonusFeat",
  item: "bonusItem",
  race: "bonusRace",
  power: "bonusPower",
  enhancement: "bonusEnhancement",
  untyped: "bonusUntyped",
};

const POWER_SCOPES: Readonly<Record<string, EffectTextId>> = {
  global: "allPowers",
  rBasic: "rangedBasic",
  mBasic: "meleeBasic",
};

const PLAIN_NUMBER = /^[-+]?\d+(?:\.\d+)?$/;

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** "surgeBon" → "Surge Bon", "per_level" → "Per level". */
function humanize(segment: string): string {
  const spaced = segment
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Bonus type of a change key's last segment ("feat", "item"...), or "" for a plain value. */
function bonusKind(kind: string | undefined, labels: EffectLabels): string {
  if (!kind || kind === "value" || kind === "base" || kind === "max") return "";
  const id = BONUS_KINDS[kind];
  return id ? labels.text(id) : humanize(kind).toLowerCase();
}

export interface ChangeLabelParts {
  /** What is changed, e.g. "AC" or "Resist Poison". */
  base: string;
  /** Bonus type, e.g. "feat", or "" when the change sets a plain value. */
  kind: string;
}

/** Splits a dnd4e change key into the thing changed and the bonus type. Unknown keys are humanized. */
export function changeLabelParts(key: string, labels: EffectLabels): ChangeLabelParts {
  const parts = key.split(".").filter(Boolean);
  if (parts[0] === "system") parts.shift();
  const [root, second, third, fourth] = parts;
  if (!root) return { base: "", kind: "" };

  const named = (table: EffectLookupTable, id: string | undefined): string =>
    id ? (labels.lookup(table, id) ?? humanize(id)) : "";
  const typed = (base: string, kind: string | undefined): ChangeLabelParts => ({
    base,
    kind: bonusKind(kind, labels),
  });

  switch (root) {
    case "defences":
      return typed(named("def", second), third);
    case "skills":
      return typed(named("skills", second), third);
    case "abilities":
      return typed(named("abilities", second), third);
    case "modifiers":
      return typed(named("modifiers", second), third);
    case "movement":
      return typed(named("movement", second), third);
    case "attributes":
      if (second === "hp") {
        if (third === "starting") return { base: labels.text("hpStarting"), kind: "" };
        if (third === "perlevel") return { base: labels.text("hpPerLevel"), kind: "" };
        return typed(labels.text("hp"), third);
      }
      if (second === "init") return typed(labels.text("initiative"), third);
      break;
    case "details":
      if (second === "surges") return typed(labels.text("healingSurges"), third);
      if (second === "surgeBon") return typed(labels.text("surgeValue"), third);
      if (second === "saves") return typed(labels.text("savingThrows"), third);
      if (second === "deathsavebon") return typed(labels.text("deathSaves"), third);
      break;
    case "resistances": {
      const what = labels.text(third === "vuln" ? "vulnerable" : "resist");
      return { base: `${what} ${named("damageTypes", second)}`.trim(), kind: "" };
    }
    case "senses":
      if (second === "special") {
        const sense = named("senses", third);
        return { base: fourth === "range" ? `${sense} ${labels.text("range")}` : sense, kind: "" };
      }
      break;
    case "encumbrance":
      return { base: labels.text("encumbrance"), kind: "" };
    case "power": {
      const what = labels.text(second === "attack" ? "attack" : "damage");
      const scopeId = third ? POWER_SCOPES[third] : undefined;
      const scope = scopeId ? labels.text(scopeId) : third ? humanize(third).toLowerCase() : "";
      return typed(scope ? `${what} (${scope})` : what, fourth);
    }
    default:
      break;
  }
  return { base: parts.map(humanize).join(" "), kind: "" };
}

/** "AC (feat)", "Resist Poison". */
export function changeLabel(key: string, labels: EffectLabels): string {
  const { base, kind } = changeLabelParts(key, labels);
  return kind ? `${base} (${kind})` : base;
}

function signed(value: number): string {
  return value < 0 ? `-${Math.abs(value)}` : `+${value}`;
}

/**
 * The change's value as text, plus the formula it came from when the value was not a plain number:
 * ADD "+2", OVERRIDE "= 12", MULTIPLY "× 2", UPGRADE "at least 1", DOWNGRADE "at most 1", CUSTOM as written.
 */
export function formatChangeValue(change: ChangeSummary, labels: EffectLabels): { value: string; formula: string } {
  const raw = change.value.trim();
  const plain = PLAIN_NUMBER.test(raw);
  const number = change.evaluated ?? (plain ? Number(raw) : null);
  const formula = !plain && raw && number !== null ? raw : "";
  const shown = number !== null ? String(number) : raw;

  switch (change.mode) {
    case EFFECT_MODE.ADD:
      return { value: number !== null ? signed(number) : `+${raw}`, formula };
    case EFFECT_MODE.OVERRIDE:
      return { value: `= ${shown}`, formula };
    case EFFECT_MODE.MULTIPLY:
      return { value: `× ${shown}`, formula };
    case EFFECT_MODE.UPGRADE:
      return { value: `${labels.text("atLeast")} ${shown}`, formula };
    case EFFECT_MODE.DOWNGRADE:
      return { value: `${labels.text("atMost")} ${shown}`, formula };
    default:
      return { value: raw, formula: "" };
  }
}

/** One readable line per change: "AC +2 (feat; @tier)". */
export function changeText(change: ChangeSummary, labels: EffectLabels): string {
  const { base, kind } = changeLabelParts(change.key, labels);
  const { value, formula } = formatChangeValue(change, labels);
  const notes = [kind, formula].filter(Boolean).join("; ");
  return `${base} ${value}${notes ? ` (${notes})` : ""}`.trim();
}

const ENTITIES: Readonly<Record<string, string>> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
};

/**
 * Plain-text paragraphs of a description: Foundry enrichers reduced to their label, tags stripped, whitespace
 * collapsed, cut at `maxChars` on a word boundary with an ellipsis.
 */
export function descriptionExcerpt(html: string, maxChars = DESCRIPTION_EXCERPT_CHARS): string[] {
  const text = html
    .replace(/@[A-Za-z]+\[[^\]]*\]\{([^}]*)\}/g, "$1")
    .replace(/@[A-Za-z]+\[[^\]]*\]/g, "")
    .replace(/\[\[(?:\/[a-z]+\s+)?[^\]]*\]\]\{([^}]*)\}/g, "$1")
    .replace(/\[\[(?:\/[a-z]+\s+)?([^\]]*)\]\]/g, "$1")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6]|tr|blockquote|section)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;|&#\d+;/gi, (entity) => ENTITIES[entity] ?? entity);

  const paragraphs = text
    .split(/\n+/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const out: string[] = [];
  let used = 0;
  for (const paragraph of paragraphs) {
    if (used + paragraph.length <= maxChars) {
      out.push(paragraph);
      used += paragraph.length + 1;
      continue;
    }
    const room = maxChars - used;
    if (room >= 40) {
      const cut = paragraph.slice(0, room);
      const atWord = cut.lastIndexOf(" ");
      out.push(`${(atWord > 20 ? cut.slice(0, atWord) : cut).trimEnd()}…`);
    } else {
      const last = out.pop();
      out.push(last !== undefined ? `${last}…` : `${paragraph.slice(0, Math.max(1, room)).trimEnd()}…`);
    }
    break;
  }
  return out;
}

function metaLine(text: string): string {
  return `<div class="pst-effect-meta">${escapeHtml(text)}</div>`;
}

/**
 * Tooltip HTML for one effect. Shows the effect's description, else its source item's description (as an
 * excerpt), else the list of changes; ongoing damage, duration and source are always listed.
 */
export function effectTooltipHtml(effect: EffectSummary, labels: EffectLabels): string {
  const parts: string[] = [];

  let title = `<span class="pst-effect-title">${escapeHtml(effect.name)}</span>`;
  if (effect.keywords) title += ` <span class="pst-effect-keywords">[${escapeHtml(effect.keywords)}]</span>`;
  if (effect.disabled) title += ` <span class="pst-effect-disabled">(${escapeHtml(labels.text("disabled"))})</span>`;
  parts.push(`<div class="pst-effect-name">${title}</div>`);

  if (effect.sourceName && effect.sourceName !== effect.name) {
    parts.push(metaLine(`${labels.text("source")}: ${effect.sourceName}`));
  }
  if (effect.duration) parts.push(metaLine(`${labels.text("duration")}: ${effect.duration}`));

  const description = effect.description.trim() || effect.sourceDescription.trim();
  const excerpt = description ? descriptionExcerpt(description) : [];
  if (excerpt.length > 0) {
    parts.push(...excerpt.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`));
  } else {
    const lines = effect.changes.filter((change) => change.key.trim()).map((change) => changeText(change, labels));
    if (lines.length > 0) {
      parts.push(`<ul class="pst-effect-changes">${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`);
    }
  }

  for (const dot of effect.dots) {
    const types = dot.types.length > 0 ? ` ${dot.types.join("/")}` : "";
    parts.push(metaLine(`${labels.text("ongoing")} ${dot.amount}${types}`));
  }

  return `<div class="pst-effect">${parts.join("")}</div>`;
}
