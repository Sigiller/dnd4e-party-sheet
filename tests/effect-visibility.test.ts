import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isHiddenEffectName } from "../src/party/effect-visibility.js";

describe("isHiddenEffectName", () => {
  it("hides the race and class stat-block effects", () => {
    for (const name of [
      "Dragonborn Race Stats",
      "Half-Elf Race Stats",
      "Warlord (Marshal) Class Stats",
      "Wizard (Arcanist) Class Stats",
      "assassin class stats",
    ]) {
      assert.ok(isHiddenEffectName(name), name);
    }
  });

  it("keeps race and class features, items and conditions", () => {
    for (const name of [
      "Dragonborn Fury",
      "Eladrin Will",
      "Human Defense Bonuses",
      "Bloodied",
      "Belt of Vigor (Level 2)",
      "Classy Stats",
      "Race Statistics",
    ]) {
      assert.ok(!isHiddenEffectName(name), name);
    }
  });
});
