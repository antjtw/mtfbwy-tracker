import { describe, expect, it } from "vitest";
import { ancestryOf } from "./ancestry";
import { choiceKey, computeHero, emptyHero, speciesKey } from "./engine";
import { languagesOf } from "./sheet";
import { stepProblems } from "./steps";
import { subspeciesAllowed } from "./packs";
import type { Hero } from "./types";

function human(sub?: string, mixed?: string): Hero {
  const h = emptyHero();
  h.species = { id: "human", subspeciesId: sub, ...(mixed ? { mixedWithId: mixed } : {}) };
  h.origin = { id: "hardened" };
  h.career = { id: "scholar" };
  h.path = { id: "wayfarer", archetypeId: "operative" };
  h.traitArray = { STR: 0, AGI: 2, RES: 0, FOR: -1, INT: 1, PRE: 1 };
  h.choices = { [choiceKey(speciesKey("human"), "any-trait")]: "INT", "path:wayfarer.skills": ["Deception", "Technology"] };
  return h;
}

describe("mixed ancestry", () => {
  it("takes the trait from the first origin and the proficiency from the second", () => {
    const solo = computeHero(human("stewjonian"));
    const mixed = computeHero(human("stewjonian", "lothalite"));
    // Stewjonian: STR +1 and Animal Handling. Lothalite: AGI +1 and Skulduggery. Mixed: STR +1 (Stewjonian) and Skulduggery (Lothalite).
    expect(mixed.traits.STR).toBe(solo.traits.STR);
    expect(mixed.traits.AGI).toBe(solo.traits.AGI);
    expect(mixed.skills.find((s) => s.skill === "Skulduggery")?.step).toBeTruthy();
    expect(mixed.skills.find((s) => s.skill === "Animal Handling")?.step).toBeFalsy();
    expect(mixed.issues.filter((i) => /ancestral|ancestry/i.test(i.message))).toEqual([]);
  });

  it("is not a mix unless a second, different origin is chosen", () => {
    expect(ancestryOf(human("lothalite")).name).toBe("Lothalite");
    expect(ancestryOf(human("lothalite", "stewjonian")).name).toBe("Lothalite and Stewjonian");
    expect(ancestryOf(human("lothalite", "lothalite")).problem).toMatch(/two different/);
    expect(ancestryOf(human("lothalite", "nowhere")).problem).toMatch(/second ancestral origin/);
    expect(stepProblems(human("lothalite", "lothalite"), "species")).toContain("Mixed ancestry needs two different ancestral origins");
  });

  it("only applies where the kinds are ancestral origins", () => {
    const h = emptyHero();
    h.species = { id: "aqualish", subspeciesId: "quara", mixedWithId: "ualaq" };
    expect(ancestryOf(h).problem).toMatch(/can’t mix/);
  });

  it("speaks a language from either origin", () => {
    expect(languagesOf(human("coruscanti", "ghorman")).speaks).toContain("Ghor");
    expect(languagesOf(human("ghorman", "coruscanti")).speaks).toContain("Ghor");
    expect(languagesOf(human("coruscanti", "alderaanian")).speaks).not.toContain("Ghor");
  });

  it("keeps add-on origins behind their book", () => {
    expect(subspeciesAllowed("human", "stewjonian", new Set(["core-rules"]))).toBe(false);
    expect(subspeciesAllowed("human", "stewjonian", new Set(["core-rules", "allies-and-adversaries"]))).toBe(true);
    expect(subspeciesAllowed("human", "alderaanian", new Set(["core-rules"]))).toBe(true);
  });
});
