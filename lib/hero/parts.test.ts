import { describe, expect, it } from "vitest";
import { emptyHero } from "./engine";
import { firstOpenPart, partCopy, partProblems, partsFor } from "./parts";
import { SPECIES } from "./data";
import { SKILL_TEXT, TRAIT_TEXT } from "./data/skillInfo";
import { SKILLS, TRAITS } from "./types";

describe("languages", () => {
  it("lists the Vox Astrum with a summary and source for each, and starting languages for the species the rulebook is clear on", async () => {
    const { LANGUAGES, SPECIES_LANGUAGES, isLanguageChoice } = await import("./data/languages");
    expect(LANGUAGES.length).toBe(18);
    for (const l of LANGUAGES) {
      expect(l.summary.length).toBeGreaterThan(10);
      expect(l.text.length).toBeGreaterThan(l.summary.length);
    }
    expect(new Set(LANGUAGES.map((l) => l.id)).size).toBe(LANGUAGES.length);
    expect(SPECIES_LANGUAGES.Human.speaks).toEqual(["Galactic Basic"]);
    expect(SPECIES_LANGUAGES.Wookiee).toEqual({ speaks: ["Shyriiwook"], understands: ["Galactic Basic"] });
    expect(isLanguageChoice("language")).toBe(true);
    expect(isLanguageChoice("language-2")).toBe(true);
    expect(isLanguageChoice("languages")).toBe(false); // a droid's five extra languages stay free text
    expect(isLanguageChoice("instrument")).toBe(false);
  });
});

describe("languages together and the path in pages", () => {
  const speciesHero = (name: string) => {
    const hero = emptyHero();
    hero.species = { id: SPECIES.find((x) => x.name === name)!.id } as typeof hero.species;
    return hero;
  };

  it("asks for a Pantoran's two languages on one page, and a droid's five on one page", () => {
    const pantoran = partsFor(speciesHero("Pantoran"), "species");
    const langs = pantoran.filter((p) => p.kind === "languages");
    expect(langs).toHaveLength(1);
    expect(langs[0]).toMatchObject({ kind: "languages", n: 2 });
    const droid = partsFor(speciesHero("Droid, third class"), "species").find((p) => p.kind === "languages");
    expect(droid).toMatchObject({ kind: "languages", n: 5 });
    // A single language is still its own page with a select link
    expect(partsFor(speciesHero("Pkorian"), "species").some((p) => p.kind === "choice")).toBe(true);
  });

  it("splits Path into the path, then the archetype, then its skills", () => {
    expect(partsFor(emptyHero(), "path").map((p) => p.key)).toEqual(["pick"]);
    const hero = emptyHero();
    hero.path = { id: "devout", archetypeId: "" } as typeof hero.path;
    const parts = partsFor(hero, "path");
    expect(parts.map((p) => p.key)).toEqual(["pick", "archetype", "pathskills"]);
    expect(partProblems(hero, "path", parts[1]).length).toBeGreaterThan(0);
    expect(firstOpenPart(hero, "path").key).toBe("archetype");
    expect(partCopy(parts[1], hero, "path")?.title).toBe("Select an archetype");
    expect(partCopy(parts[2], hero, "path")?.title).toBe("Choose 2 skills");
  });
});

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
