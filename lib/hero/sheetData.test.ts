import { describe, expect, it } from "vitest";
import { emptyHero } from "./engine";
import { buildSheet, languagesOf } from "./sheet";

function hero() {
  const h = emptyHero();
  h.identity.name = "Kess";
  h.species = { id: "twilek" };
  h.origin = { id: "hardened" };
  h.path = { id: "sentinel", archetypeId: "striker" };
  h.career = { id: "smuggler" };
  h.traitArray = { STR: 0, AGI: 2, RES: 1, FOR: 1, INT: 0, PRE: -1 };
  return h;
}

describe("the sheet's numbers and what sits behind them", () => {
  it("shows real damage thresholds and what builds them", () => {
    const s = buildSheet(hero());
    expect(s.thresholds).toEqual({ minor: 1, major: 5, severe: 10, massive: 20 });
    expect(s.ledgers.major.map((r) => [r.source, r.amount])).toEqual([["Species threshold", 3], ["Resilience", 2]]);
    expect(s.ledgers.evasion.reduce((n, r) => n + r.amount, 0)).toBe(s.evasion);
    expect(s.ledgers.traits.AGI.map((r) => r.source)).toEqual(["Starting array", "Twi’lek"]);
  });

  it("gathers the languages a Hero speaks, including ones chosen in the builder", () => {
    const h = hero();
    expect(languagesOf(h).speaks).toEqual(["Galactic Basic", "Twi’leki"]);
    h.choices["origin:hardened.language"] = "Huttese";
    h.choices["species:twilek.languages"] = ["Bocce", "Huttese"];
    expect(languagesOf(h).speaks).toEqual(["Galactic Basic", "Twi’leki", "Huttese", "Bocce"]);
    expect(buildSheet(h).proficiencies.tools).toEqual(["Thieves’ tools"]);
  });

  it("starts with an unarmed slot and two empty weapon slots, keeping what was saved", () => {
    const s = buildSheet(hero());
    expect(s.loadout.map((w) => w.name)).toEqual(["Unarmed", "", ""]);
    const h = hero();
    h.play = { used: {}, credits: 400, loadout: [{ id: "a", name: "Fist", kind: "", trait: "STR", proficient: true, damage: "1d4" }] };
    const t = buildSheet(h);
    expect(t.loadout[0].name).toBe("Fist");
    expect(t.loadout).toHaveLength(3);
    expect(t.credits).toBe(400);
  });
});
