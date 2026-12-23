import { describe, expect, it } from "vitest";
import { computeHero } from "./engine";
import { garyWoodland } from "./gary";

describe("Gary Woodland (build spec)", () => {
  const d = computeHero(garyWoodland());
  it("matches the spec's numbers", () => {
    expect(d.characterLevel).toBe(9);
    expect(d.proficiencyBonus).toBe(4);
    expect(d.traits).toEqual({ STR: 2, AGI: 5, RES: 0, FOR: -1, INT: 3, PRE: 1 });
    expect(d.slots).toEqual({ hp: 10, willpower: 9 });
    expect(d.thresholds).toEqual({ minor: 2, major: 7, severe: 14, massive: 28 });
    expect(d.saves.filter((s) => s.proficient).map((s) => `${s.trait}${s.modifier}`)).toEqual(["AGI9", "PRE5"]);
    expect(d.casting[0].modifier).toBe(7);
  });
  it("has the spec's skills and no open choices", () => {
    expect(d.skills.filter((s) => s.step > 0).map((s) => [s.skill, s.modifier])).toEqual([["Athletics", 6], ["Deception", 5], ["Negotiation", 5], ["Skulduggery", 9], ["Stealth", 9]]);
    expect(d.issues).toEqual([]);
    expect(d.pendingCards).toEqual([]);
  });
});
