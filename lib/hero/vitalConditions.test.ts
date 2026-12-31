import { describe, expect, it } from "vitest";
import { conditionsToGain, damageLands } from "./vitalConditions";

const t = (hpUsed: number, wpUsed: number, hpMax = 6, wpMax = 8) => ({ hpUsed, hpMax, wpUsed, wpMax });

describe("conditions given automatically", () => {
  it("the last Hit Point slot gives Dying", () => {
    expect(conditionsToGain(t(5, 0), t(6, 0), [])).toEqual(["dying"]);
  });
  it("the last Willpower slot gives Unconscious", () => {
    expect(conditionsToGain(t(0, 7), t(0, 8), [])).toEqual(["unconscious"]);
  });
  it("both at once give both", () => {
    expect(conditionsToGain(t(5, 7), t(6, 8), [])).toEqual(["dying", "unconscious"]);
  });
  it("nothing for a Hero who already has it, or who was already at zero", () => {
    expect(conditionsToGain(t(5, 0), t(6, 0), ["dying"])).toEqual([]);
    expect(conditionsToGain(t(6, 0), t(6, 1), [])).toEqual([]);
    expect(conditionsToGain(t(6, 0), t(6, 0), [])).toEqual([]);
  });
  it("nothing while slots are left, or with no slots unlocked", () => {
    expect(conditionsToGain(t(2, 2), t(3, 3), [])).toEqual([]);
    expect(conditionsToGain(t(0, 0, 0, 0), t(0, 0, 0, 0), [])).toEqual([]);
  });
  it("clearing never takes a condition away", () => {
    expect(conditionsToGain(t(6, 0), t(5, 0), ["dying"])).toEqual([]);
  });
});

describe("where damage lands", () => {
  it("on Hit Points while there are some left", () => {
    expect(damageLands({ used: 1, max: 6 }, { used: 0, max: 8 }, "major")).toMatchObject({ field: "hp_used", used: 3, marked: 2 });
  });
  it("on Willpower once Hit Points are gone: the rulebook's 13 damage marks two", () => {
    expect(damageLands({ used: 6, max: 6 }, { used: 2, max: 8 }, "major")).toMatchObject({ field: "wp_used", used: 4, marked: 2, remaining: 4 });
  });
  it("never past the last Willpower slot", () => {
    expect(damageLands({ used: 6, max: 6 }, { used: 7, max: 8 }, "massive")).toMatchObject({ field: "wp_used", used: 8, marked: 1, remaining: 0 });
  });
});
