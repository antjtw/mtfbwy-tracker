import { describe, expect, it } from "vitest";
import { emptyHero } from "./engine";
import { firstOpenPart, partCopy, partProblems, partsFor } from "./parts";
import { SPECIES } from "./data";
import { SKILL_TEXT, TRAIT_TEXT } from "./data/skillInfo";
import { SKILLS, TRAITS } from "./types";

describe("one decision per page", () => {
  it("has just the pick until something is chosen", () => {
    expect(partsFor(emptyHero(), "species").map((p) => p.key)).toEqual(["pick"]);
    expect(partsFor(emptyHero(), "origin").map((p) => p.key)).toEqual(["pick"]);
  });

  it("adds a kind page for a species that has kinds, then a page for each of its choices", () => {
    const withKinds = SPECIES.find((s) => s.subspecies && s.subspecies.length)!;
    const hero = emptyHero();
    hero.species = { id: withKinds.id } as typeof hero.species;
    const keys = partsFor(hero, "species").map((p) => p.key);
    expect(keys.slice(0, 2)).toEqual(["pick", "kind"]);
    expect(keys.length).toBe(2 + withKinds.choices.length);
  });

  it("asks for each choice on its own page and knows what is missing on that page only", () => {
    // Text answers (a language, an instrument) are optional; skills, traits and bundles are not
    const withChoice = SPECIES.find((s) => !s.subspecies && s.choices.length === 1 && s.choices[0].kind !== "text")!;
    const hero = emptyHero();
    hero.species = { id: withChoice.id } as typeof hero.species;
    const parts = partsFor(hero, "species");
    expect(parts.length).toBe(1 + withChoice.choices.length);
    expect(partProblems(hero, "species", parts[0])).toEqual([]);
    expect(partProblems(hero, "species", parts[1]).length).toBeGreaterThan(0);
    expect(firstOpenPart(hero, "species").key).toBe(parts[1].key);
    expect(partCopy(parts[1], hero, "species")?.title).toBeTruthy();
  });

  it("describes every skill and trait for the options", () => {
    for (const s of SKILLS) expect(SKILL_TEXT[s.name].length).toBeGreaterThan(10);
    for (const t of TRAITS) expect(TRAIT_TEXT[t].length).toBeGreaterThan(10);
  });
});
