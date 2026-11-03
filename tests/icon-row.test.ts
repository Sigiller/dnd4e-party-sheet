import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SLOTS,
  ICON_GAP,
  ICON_SIZE,
  NAME_MIN_WIDTH,
  ROW_GAP,
  maxIconSlots,
  nameReserve,
  splitOverflow,
} from "../src/app/components/members/iconRow.js";

describe("nameReserve", () => {
  it("keeps the minimum width on narrow rows", () => {
    assert.equal(nameReserve(300), NAME_MIN_WIDTH);
  });

  it("grows with the row once the share exceeds the minimum", () => {
    assert.equal(nameReserve(1000), 350);
  });
});

describe("maxIconSlots", () => {
  it("falls back to a default before the row is measured", () => {
    assert.equal(maxIconSlots(0), DEFAULT_SLOTS);
    assert.equal(maxIconSlots(Number.NaN), DEFAULT_SLOTS);
  });

  it("fits 14 tiles in a 700px row (the sheet at its default width)", () => {
    assert.equal(maxIconSlots(700), 14);
  });

  it("fits 6 tiles in a 400px row", () => {
    assert.equal(maxIconSlots(400), 6);
  });

  it("never drops below one slot", () => {
    assert.equal(maxIconSlots(200), 1);
    assert.equal(maxIconSlots(50), 1);
  });

  it("never claims more width than the row leaves beside the name", () => {
    for (const rowWidth of [250, 320, 480, 640, 700, 920, 1280, 1600]) {
      const slots = maxIconSlots(rowWidth);
      const used = slots * ICON_SIZE + (slots - 1) * ICON_GAP;
      const available = rowWidth - nameReserve(rowWidth) - ROW_GAP;
      assert.ok(slots === 1 || used <= available, `${rowWidth}px: ${used} > ${available}`);
    }
  });
});

describe("splitOverflow", () => {
  const items = ["vision", "a", "b", "c", "d"];

  it("shows everything when it fits", () => {
    assert.deepEqual(splitOverflow(items, 5), { visible: items, hidden: [] });
    assert.deepEqual(splitOverflow([], 3), { visible: [], hidden: [] });
  });

  it("reserves the last slot for the +N button when items overflow", () => {
    assert.deepEqual(splitOverflow(items, 3), { visible: ["vision", "a"], hidden: ["b", "c", "d"] });
  });

  it("keeps the first item (vision) visible even with a single slot", () => {
    assert.deepEqual(splitOverflow(items, 1), { visible: ["vision"], hidden: ["a", "b", "c", "d"] });
    assert.deepEqual(splitOverflow(items, 0), { visible: ["vision"], hidden: ["a", "b", "c", "d"] });
  });
});
