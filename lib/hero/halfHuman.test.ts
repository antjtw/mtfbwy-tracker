import { describe, expect, it } from "vitest";
import bundled from "./data/cards.json";
import { computeHero } from "./engine";
import { FEATURE_TAGS, SPECIES_FEATURES, featureSlug } from "./data/features";
import { SPECIES_BY_ID } from "./data/species";
import { halfFeatures, halfHumanProblems, otherHalves, speciesFeaturesOf, speciesOf } from "./halfHuman";
import { kevmoJareni } from "./kevmo";
import { buildSheet, languagesOf } from "./sheet";
import { stepProblems } from "./steps";

const CARDS = bundled as unknown as Parameters<typeof buildSheet>[1];

describe("Umbaran", () => {
  it("has the rulebook's numbers", () => {
    const u = SPECIES_BY_ID.umbaran;
    expect(u.threshold).toBe(3);
    expect(u.grants.filter((g) => g.type === "trait_increase").map((g) => (g.type === "trait_increase" ? `${g.trait}+${g.amount}` : ""))).toEqual(["INT+1", "PRE+1"]);
    expect(speciesFeaturesOf({ id: "umbaran" }).map((f) => f.name)).toEqual(["Shadow-born eyes", "Shadow people"]);
  });
});

describe("Half-human rules", () => {
  it("takes the other half's increases, can move one, and refuses both on one trait", () => {
    const ref = { id: "half-human", otherHalfId: "umbaran" };
    expect(speciesOf(ref)!.grants.map((g) => (g.type === "trait_increase" ? g.trait : ""))).toEqual(["INT", "PRE"]);
    expect(speciesOf({ ...ref, redirect: { from: "PRE", to: "FOR" } })!.grants.map((g) => (g.type === "trait_increase" ? g.trait : ""))).toEqual(["INT", "FOR"]);
    expect(halfHumanProblems({ ...ref, redirect: { from: "PRE", to: "INT" } })).toEqual(["Both increases can’t land on the same trait"]);
    expect(halfHumanProblems({ id: "half-human" })).toEqual(["Choose the other half"]);
    expect(halfHumanProblems({ id: "half-human", otherHalfId: "human" })).toEqual(["That species can’t be the other half of a Half-human"]);
  });

  it("uses the lower threshold", () => {
    expect(speciesOf({ id: "half-human", otherHalfId: "umbaran" })!.threshold).toBe(3);
    expect(speciesOf({ id: "half-human", otherHalfId: "anzellan" })!.threshold).toBe(2);
    expect(speciesOf({ id: "half-human", otherHalfId: "dashade" })!.threshold).toBe(3);
  });

  it("keeps Defiant and drops vision and body features", () => {
    const names = (id: string) => speciesFeaturesOf({ id: "half-human", otherHalfId: id }).map((f) => f.name.trim());
    expect(names("umbaran")).toEqual(["Defiant", "Shadow people"]);
    expect(names("rodian")).toEqual(["Defiant", "Predator senses"]);
    expect(names("aqualish")).toEqual(["Defiant"]);
  });

  it("lets the GM remove one more feature", () => {
    const f = halfFeatures({ id: "half-human", otherHalfId: "umbaran", removedFeature: "shadow-people", removedNote: "Too strong with Defiant" });
    expect(f.kept).toEqual([]);
    expect(f.left.map((l) => l.why)).toEqual(["vision", "GM"]);
  });

  it("offers every playable species except Human, Half-human and droids", () => {
    const ids = otherHalves().map((s) => s.id);
    expect(ids).toContain("umbaran");
    expect(ids).not.toContain("human");
    expect(ids).not.toContain("half-human");
    expect(ids.some((i) => i.startsWith("droid"))).toBe(false);
  });

  it("only tags features that exist", () => {
    // a tag with no matching feature is a typo
    const bad = Object.keys(FEATURE_TAGS).filter((k) => {
      const [sp, slug] = k.split(":");
      return !(SPECIES_FEATURES[sp] ?? []).some((f) => featureSlug(f.name) === slug);
    });
    expect(bad).toEqual([]);
  });
});

describe("Kevmo Jareni (build spec v1.2, revision 2)", () => {
  const h = kevmoJareni();
  const d = computeHero(h);
  const s = buildSheet(h, CARDS);

  it("has no issues and the species step is complete", () => {
    expect(d.issues).toEqual([]);
    expect(stepProblems(h, "species")).toEqual([]);
  });
  it("has the spec's traits, thresholds and proficiency bonus", () => {
    expect(d.traits).toEqual({ STR: 0, AGI: 3, RES: 2, FOR: 4, INT: 1, PRE: -1 });
    expect(d.thresholds).toEqual({ minor: 2, major: 7, severe: 14, massive: 28 });
    expect(d.proficiencyBonus).toBe(3);
  });
  it("has the spec's skills and saves", () => {
    const skill = (n: string) => s.skills.find((x) => x.skill === n)!.modifier;
    expect([skill("Insight"), skill("Athletics"), skill("Coordination"), skill("Technology")]).toEqual([5, 3, 6, 4]);
    expect(s.saves.filter((x) => x.proficient).map((x) => `${x.trait}${x.modifier}`)).toEqual(["STR3", "FOR7"]);
    expect(s.casting[0].modifier).toBe(7);
  });
  it("has Defiant and Shadow people but not Shadow-born eyes", () => {
    const names = s.abilities.map((a) => a.name);
    expect(names).toContain("Defiant");
    expect(names).toContain("Shadow people");
    expect(names).not.toContain("Shadow-born eyes");
  });
  it("speaks Galactic Basic and Umbaran", () => {
    expect(languagesOf(h).speaks).toEqual(["Galactic Basic", "Umbaran"]);
  });
  it("adds Untouchable's FOR to Evasion", () => {
    const base = d.evasion;
    const row = s.effects.find((e) => e.source === "Untouchable");
    expect(row?.amount).toBe(4);
    expect(base + (row?.amount ?? 0)).toBe(base + 4);
  });
});
