import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_AROUND_ICON,
  SENSE_ICONS,
  SENSE_ICON_FALLBACK,
  senseEntries,
  senseLabels,
} from "../src/party/senses.js";

// Keys and labels as in dnd4e 0.9.3 CONFIG.DND4E.senses; "blind" has no config entry.
const config = {
  nv: { label: "DND4E.VisionNormal" },
  lv: { label: "DND4E.VisionLowLight" },
  dv: { label: "DND4E.SpecialSensesDV" },
  bs: { label: "DND4E.SpecialSensesBS" },
  ts: { label: "DND4E.SpecialSensesTS" },
};

const strings: Record<string, string> = {
  "DND4E.VisionNormal": "Normal Vision",
  "DND4E.VisionLowLight": "Low-Light Vision",
  "DND4E.SpecialSensesDV": "Darkvision",
  "DND4E.VisionBlind": "Blind",
  "DND4E.SpecialSensesAA": "All-Around Vision",
  "DND4E.SpecialSensesBS": "Blindsight",
  "DND4E.SpecialSensesTS": "Tremorsense",
};
const localize = (key: string): string => strings[key] ?? key;

describe("member card sense labels", () => {
  it("returns nothing without senses data", () => {
    assert.deepEqual(senseLabels(undefined, config, localize), []);
  });

  it("lists normal vision, the default sight mode, so the vision icon is always there", () => {
    assert.deepEqual(senseLabels({ basic: "nv" }, config, localize), ["Normal Vision"]);
    assert.deepEqual(senseLabels({}, config, localize), ["Normal Vision"]);
  });

  it("labels low-light vision and darkvision from senses.basic", () => {
    assert.deepEqual(senseLabels({ basic: "lv" }, config, localize), ["Low-Light Vision"]);
    assert.deepEqual(senseLabels({ basic: "dv" }, config, localize), ["Darkvision"]);
  });

  it("labels a blind actor although blind has no config entry", () => {
    assert.deepEqual(senseLabels({ basic: "blind" }, config, localize), ["Blind"]);
  });

  it("ignores a basic sight mode missing from the config", () => {
    assert.deepEqual(senseLabels({ basic: "xray" }, config, localize), []);
  });

  it("lists darkvision granted through senses.special with its range, after the sight mode", () => {
    const senses = { basic: "nv", special: { dv: { value: true, range: 50 } } };
    assert.deepEqual(senseLabels(senses, config, localize), ["Normal Vision", "Darkvision 50"]);
  });

  it("lists a basic sight mode once when senses.special repeats it, keeping the range", () => {
    assert.deepEqual(
      senseLabels({ basic: "dv", special: { dv: { value: true, range: 50 } } }, config, localize),
      ["Darkvision 50"]
    );
    assert.deepEqual(
      senseLabels({ basic: "dv", special: { dv: { value: true, range: null } } }, config, localize),
      ["Darkvision"]
    );
  });

  it("keeps the repeated sight mode first even when special lists it later", () => {
    const senses = { basic: "dv", special: { bs: { value: true, range: 10 }, dv: { value: true, range: 50 } } };
    assert.deepEqual(senseLabels(senses, config, localize), ["Darkvision 50", "Blindsight 10"]);
  });

  it("lists a different sight mode from senses.special after the basic one", () => {
    const senses = { basic: "lv", special: { dv: { value: true, range: 50 } } };
    assert.deepEqual(senseLabels(senses, config, localize), ["Low-Light Vision", "Darkvision 50"]);
  });

  it("never lists normal vision from senses.special", () => {
    const senses = { basic: "lv", special: { nv: { value: true, range: null } } };
    assert.deepEqual(senseLabels(senses, config, localize), ["Low-Light Vision"]);
  });

  it("keeps a special sense next to a blind basic mode", () => {
    const senses = { basic: "blind", special: { dv: { value: true, range: 50 } } };
    assert.deepEqual(senseLabels(senses, config, localize), ["Blind", "Darkvision 50"]);
  });

  it("appends special senses with range, all-around vision and custom entries", () => {
    const senses = {
      basic: "lv",
      special: { bs: { value: true, range: 10 }, ts: { value: false, range: 5 } },
      allAround: true,
      custom: "Truesight; ; Scent",
    };
    assert.deepEqual(senseLabels(senses, config, localize), [
      "Low-Light Vision",
      "Blindsight 10",
      "All-Around Vision",
      "Truesight",
      "Scent",
    ]);
  });

  it("skips special senses whose range is zero, blank or unknown", () => {
    const senses = { special: { bs: { value: true, range: 0 }, ts: { value: true, range: null } } };
    assert.deepEqual(senseLabels(senses, config, localize), ["Normal Vision", "Blindsight", "Tremorsense"]);
  });
});

describe("member card sense icons", () => {
  it("uses a distinct Foundry core icon per basic sight mode", () => {
    for (const basic of ["nv", "lv", "dv", "blind"]) {
      const [vision] = senseEntries({ basic }, config, localize);
      assert.equal(vision?.key, basic);
      assert.equal(vision?.img, SENSE_ICONS[basic]);
      assert.match(vision?.img ?? "", /^icons\/svg\/[a-z-]+\.svg$/);
    }
    assert.equal(new Set(["nv", "lv", "dv", "blind"].map((key) => SENSE_ICONS[key])).size, 4);
  });

  it("gives special senses their own icons and falls back for unknown or custom ones", () => {
    const senses = {
      basic: "nv",
      special: { bs: { value: true, range: 10 }, ts: { value: true, range: null } },
      allAround: true,
      custom: "Scent",
    };
    const entries = senseEntries(senses, config, localize);
    assert.deepEqual(
      entries.map((entry) => [entry.key, entry.img]),
      [
        ["nv", SENSE_ICONS.nv],
        ["bs", SENSE_ICONS.bs],
        ["ts", SENSE_ICONS.ts],
        ["allAround", ALL_AROUND_ICON],
        ["custom:0", SENSE_ICON_FALLBACK],
      ]
    );
  });

  it("keys custom entries uniquely", () => {
    const entries = senseEntries({ custom: "Scent; Scent" }, config, localize);
    assert.deepEqual(
      entries.map((entry) => entry.key),
      ["nv", "custom:0", "custom:1"]
    );
  });
});
