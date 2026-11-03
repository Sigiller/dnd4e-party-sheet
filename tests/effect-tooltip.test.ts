import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  EFFECT_MODE,
  type EffectLabels,
  type EffectSummary,
  changeLabel,
  changeText,
  descriptionExcerpt,
  effectTooltipHtml,
} from "../src/party/effect-tooltip.js";

const texts: Record<string, string> = {
  hp: "Hit points",
  hpStarting: "Hit points at 1st level",
  hpPerLevel: "Hit points per level",
  initiative: "Initiative",
  healingSurges: "Healing surges",
  surgeValue: "Surge value",
  savingThrows: "Saving throws",
  deathSaves: "Death saves",
  encumbrance: "Carrying capacity",
  resist: "Resist",
  vulnerable: "Vulnerable",
  range: "range",
  damage: "Damage",
  attack: "Attack",
  allPowers: "all powers",
  rangedBasic: "ranged basic",
  meleeBasic: "melee basic",
  ongoing: "Ongoing",
  source: "Source",
  duration: "Duration",
  disabled: "disabled",
  atLeast: "at least",
  atMost: "at most",
  bonusFeat: "feat",
  bonusItem: "item",
  bonusRace: "racial",
  bonusPower: "power",
  bonusEnhancement: "enhancement",
  bonusUntyped: "untyped",
};

const tables: Record<string, Record<string, string>> = {
  def: { ac: "AC", fort: "Fortitude", ref: "Reflex", wil: "Will" },
  skills: { his: "History", arc: "Arcana", dun: "Dungeoneering" },
  abilities: { str: "Strength" },
  modifiers: { attack: "Global Attack Modifier", skills: "Global Skill Check Modifier" },
  damageTypes: { poison: "Poison", thunder: "Thunder", fire: "Fire" },
  senses: { dv: "Darkvision" },
  movement: { fly: "Fly" },
};

const labels: EffectLabels = {
  text: (id) => texts[id] ?? id,
  lookup: (table, id) => tables[table]?.[id],
};

const change = (key: string, mode: number, value: string, evaluated: number | null = null) => ({
  key,
  mode,
  value,
  evaluated,
});

describe("changeLabel", () => {
  it("names defences, skills, abilities, modifiers and movement from the config tables with the bonus type", () => {
    assert.equal(changeLabel("system.defences.ac.feat", labels), "AC (feat)");
    assert.equal(changeLabel("system.defences.wil.race", labels), "Will (racial)");
    assert.equal(changeLabel("system.defences.ref.value", labels), "Reflex");
    assert.equal(changeLabel("system.skills.his.untyped", labels), "History (untyped)");
    assert.equal(changeLabel("system.abilities.str.enhancement", labels), "Strength (enhancement)");
    assert.equal(changeLabel("system.modifiers.attack.feat", labels), "Global Attack Modifier (feat)");
    assert.equal(changeLabel("system.movement.fly.item", labels), "Fly (item)");
  });

  it("names hit points, initiative, surges and saves", () => {
    assert.equal(changeLabel("system.attributes.hp.starting", labels), "Hit points at 1st level");
    assert.equal(changeLabel("system.attributes.hp.perlevel", labels), "Hit points per level");
    assert.equal(changeLabel("system.attributes.hp.max", labels), "Hit points");
    assert.equal(changeLabel("system.attributes.init.untyped", labels), "Initiative (untyped)");
    assert.equal(changeLabel("system.details.surges.max", labels), "Healing surges");
    assert.equal(changeLabel("system.details.surges.feat", labels), "Healing surges (feat)");
    assert.equal(changeLabel("system.details.surgeBon.item", labels), "Surge value (item)");
    assert.equal(changeLabel("system.details.saves.untyped", labels), "Saving throws (untyped)");
    assert.equal(changeLabel("system.details.deathsavebon.feat", labels), "Death saves (feat)");
  });

  it("names resistances, vulnerabilities, senses, carrying capacity and power damage", () => {
    assert.equal(changeLabel("system.resistances.poison.res", labels), "Resist Poison");
    assert.equal(changeLabel("system.resistances.thunder.vuln", labels), "Vulnerable Thunder");
    assert.equal(changeLabel("system.senses.special.dv.value", labels), "Darkvision");
    assert.equal(changeLabel("system.senses.special.dv.range", labels), "Darkvision range");
    assert.equal(changeLabel("system.encumbrance.formulaNorm", labels), "Carrying capacity");
    assert.equal(changeLabel("power.damage.global.untyped", labels), "Damage (all powers) (untyped)");
    assert.equal(changeLabel("power.damage.rBasic.item", labels), "Damage (ranged basic) (item)");
    assert.equal(changeLabel("power.attack.mBasic.feat", labels), "Attack (melee basic) (feat)");
  });

  it("humanizes keys it does not know and skips the system prefix", () => {
    assert.equal(changeLabel("system.details.exp.bonusXp", labels), "Details Exp Bonus Xp");
    assert.equal(changeLabel("system.skills.ste.untyped", labels), "Ste (untyped)");
    assert.equal(changeLabel("", labels), "");
  });
});

describe("changeText", () => {
  it("shows additive bonuses signed with the bonus type", () => {
    assert.equal(changeText(change("system.skills.his.untyped", EFFECT_MODE.ADD, "2"), labels), "History +2 (untyped)");
    assert.equal(
      changeText(change("system.details.surges.untyped", EFFECT_MODE.ADD, "-2"), labels),
      "Healing surges -2 (untyped)"
    );
    assert.equal(changeText(change("system.defences.ac.value", EFFECT_MODE.ADD, "1"), labels), "AC +1");
  });

  it("shows the evaluated number and keeps the formula for reference", () => {
    assert.equal(
      changeText(change("system.details.surges.max", EFFECT_MODE.ADD, "7+@conMod", 9), labels),
      "Healing surges +9 (7+@conMod)"
    );
    assert.equal(
      changeText(change("system.defences.wil.feat", EFFECT_MODE.ADD, "@tier", 2), labels),
      "Will +2 (feat; @tier)"
    );
    assert.equal(
      changeText(change("power.damage.global.untyped", EFFECT_MODE.ADD, "1 * @bloodied", 0), labels),
      "Damage (all powers) +0 (untyped; 1 * @bloodied)"
    );
  });

  it("falls back to the raw formula when it could not be evaluated", () => {
    assert.equal(
      changeText(change("system.modifiers.attack.feat", EFFECT_MODE.ADD, "@tiear"), labels),
      "Global Attack Modifier +@tiear (feat)"
    );
  });

  it("formats override, multiply, upgrade, downgrade and custom modes", () => {
    assert.equal(
      changeText(change("system.attributes.hp.starting", EFFECT_MODE.OVERRIDE, "12"), labels),
      "Hit points at 1st level = 12"
    );
    assert.equal(
      changeText(change("system.senses.special.dv.value", EFFECT_MODE.OVERRIDE, "true"), labels),
      "Darkvision = true"
    );
    assert.equal(
      changeText(change("system.encumbrance.formulaNorm", EFFECT_MODE.OVERRIDE, "@abilities.str.value * 10 + 200", 300), labels),
      "Carrying capacity = 300 (@abilities.str.value * 10 + 200)"
    );
    assert.equal(
      changeText(change("system.resistances.poison.res", EFFECT_MODE.UPGRADE, "5 * @tier", 10), labels),
      "Resist Poison at least 10 (5 * @tier)"
    );
    assert.equal(changeText(change("system.defences.ac.value", EFFECT_MODE.DOWNGRADE, "20"), labels), "AC at most 20");
    assert.equal(changeText(change("system.defences.ac.value", EFFECT_MODE.MULTIPLY, "2"), labels), "AC × 2");
    assert.equal(changeText(change("system.defences.ac.value", EFFECT_MODE.CUSTOM, "weird"), labels), "AC weird");
  });
});

describe("descriptionExcerpt", () => {
  it("strips tags, decodes entities and keeps paragraphs", () => {
    assert.deepEqual(
      descriptionExcerpt("<p><strong>Property:</strong> Gain a +1 item bonus.</p><p>Level&nbsp;2 &amp; up<br>Second line</p>"),
      ["Property: Gain a +1 item bonus.", "Level 2 & up", "Second line"]
    );
  });

  it("reduces Foundry enrichers to their label or text", () => {
    assert.deepEqual(
      descriptionExcerpt("See @UUID[Compendium.x.Item.abc]{Second Wind} and roll [[/r 1d6+2]]{a die} or [[/r 2d4]]."),
      ["See Second Wind and roll a die or 2d4."]
    );
    assert.deepEqual(descriptionExcerpt("Ref @UUID[Item.abc] here"), ["Ref here"]);
  });

  it("cuts long text at a word boundary with an ellipsis", () => {
    const words = Array.from({ length: 200 }, (_, i) => `word${i}`).join(" ");
    const [only] = descriptionExcerpt(`<p>${words}</p>`, 100);
    assert.ok(only !== undefined && only.length <= 101, only);
    assert.ok(only?.endsWith("…"));
    assert.ok(!only?.includes("word1 …"));
  });

  it("marks truncation on the previous paragraph when the next one does not fit", () => {
    const text = `<p>${"a".repeat(90)}</p><p>${"b".repeat(90)}</p>`;
    assert.deepEqual(descriptionExcerpt(text, 100), [`${"a".repeat(90)}…`]);
  });

  it("returns nothing for empty markup", () => {
    assert.deepEqual(descriptionExcerpt("<p></p>"), []);
  });
});

describe("effectTooltipHtml", () => {
  const base: EffectSummary = {
    name: "Belt of Vigor",
    disabled: false,
    description: "",
    sourceName: "Belt of Vigor (Level 2)",
    sourceDescription: "",
    changes: [change("system.details.surgeBon.item", EFFECT_MODE.ADD, "1")],
    dots: [],
    duration: "",
    keywords: "",
  };

  it("prefers the effect's own description, then the source description, then the changes", () => {
    const own = effectTooltipHtml({ ...base, description: "<p>Own text</p>", sourceDescription: "<p>Item text</p>" }, labels);
    assert.ok(own.includes("<p>Own text</p>"));
    assert.ok(!own.includes("Item text"));
    assert.ok(!own.includes("pst-effect-changes"));

    const source = effectTooltipHtml({ ...base, sourceDescription: "<p>Item text</p>" }, labels);
    assert.ok(source.includes("<p>Item text</p>"));
    assert.ok(!source.includes("pst-effect-changes"));

    const settings = effectTooltipHtml(base, labels);
    assert.ok(settings.includes('<ul class="pst-effect-changes"><li>Surge value +1 (item)</li></ul>'));
  });

  it("lists the source, duration, keywords, disabled state and ongoing damage", () => {
    const html = effectTooltipHtml(
      {
        ...base,
        name: "Burning",
        sourceName: "Flame Spiral",
        disabled: true,
        keywords: "Fire",
        duration: "Save ends",
        dots: [{ amount: "5", types: ["Fire"] }],
        changes: [],
      },
      labels
    );
    assert.ok(html.includes('<span class="pst-effect-title">Burning</span>'));
    assert.ok(html.includes("[Fire]"));
    assert.ok(html.includes("(disabled)"));
    assert.ok(html.includes("Source: Flame Spiral"));
    assert.ok(html.includes("Duration: Save ends"));
    assert.ok(html.includes("Ongoing 5 Fire"));
  });

  it("omits the source line when it repeats the effect name and skips empty change keys", () => {
    const html = effectTooltipHtml(
      { ...base, sourceName: "Belt of Vigor", changes: [change("", EFFECT_MODE.ADD, "")] },
      labels
    );
    assert.ok(!html.includes("Source:"));
    assert.ok(!html.includes("pst-effect-changes"));
  });

  it("escapes markup in names and settings but not in the structure", () => {
    const html = effectTooltipHtml(
      { ...base, name: "<b>Bold</b> & co", changes: [change("system.defences.ac.value", EFFECT_MODE.CUSTOM, "<x>")] },
      labels
    );
    assert.ok(html.includes("&lt;b&gt;Bold&lt;/b&gt; &amp; co"));
    assert.ok(html.includes("<li>AC &lt;x&gt;</li>"));
  });
});
