import { describe, expect, it } from "vitest";
import { SPECIES } from "./data/species";
import { sourceAlias, sourceFor, SOURCE_SPECIES } from "./data/speciesSource";
import { SPECIES_BLURBS } from "./data/blurbs";
import { SPECIES_FEATURES } from "./data/features";

const CODES: Record<string, string> = { strength: "STR", agility: "AGI", resilience: "RES", intelligence: "INT", presence: "PRE", force: "FOR" };
/** "Strength (STR) +1" or "Presence +1" */
const TRAIT = /(Strength|Agility|Resilience|Intelligence|Presence|Force)(?:\s*\([A-Z]{3}\))?\s*\+(\d)/gi;

describe("species in the builder match the rulebook text", () => {
  const covered = SPECIES.filter((s) => sourceFor(s.id));

  it("covers nearly every species", () => {
    // Pantoran, Pkorian, Besalisk and Anzellan are not in the pages read so far
    expect(SPECIES.filter((s) => !sourceFor(s.id)).map((s) => s.name).sort()).toEqual(["Anzellan", "Besalisk", "Pantoran", "Pkorian"]);
  });

  it("has every source species in the builder", () => {
    const ids = new Set(SPECIES.map((s) => sourceAlias(s.id)));
    expect(SOURCE_SPECIES.filter((s) => !ids.has(s.id)).map((s) => s.name)).toEqual([]);
  });

  it("agrees on damage threshold", () => {
    for (const sp of covered) expect({ name: sp.name, threshold: String(sp.threshold) }).toEqual({ name: sp.name, threshold: sourceFor(sp.id)!.facts["Species Damage Threshold"] });
  });

  it("agrees on fixed trait increases", () => {
    for (const sp of covered) {
      const text = sourceFor(sp.id)!.facts["Trait increases"] ?? "";
      if (/varies|choose|any/i.test(text) || sp.subspecies) continue; // with a choice of kind the increases belong to the kind
      const fromSource = [...text.matchAll(TRAIT)].map((m) => `${CODES[m[1].toLowerCase()]}+${m[2]}`).sort();
      const mine = sp.grants.flatMap((g) => (g.type === "trait_increase" ? [`${g.trait}+${g.amount}`] : [])).sort();
      expect({ name: sp.name, traits: mine }).toEqual({ name: sp.name, traits: fromSource });
    }
  });

  it("shows the rulebook's blurb and features", () => {
    for (const sp of covered) {
      const s = sourceFor(sp.id)!;
      if (s.blurb) expect(SPECIES_BLURBS[sp.id]).toBe(s.blurb);
      // Every ability shown says what the rulebook says
      const bySrc = new Map(s.features.map((f) => [f.name.replace(/\s*\(optional\)/i, "").trim().toLowerCase(), f.text]));
      for (const f of SPECIES_FEATURES[sp.id]) {
        const want = bySrc.get(f.name.replace(/\s*\(optional\)/i, "").trim().toLowerCase());
        if (want) expect({ sp: sp.name, f: f.name, text: f.text }).toEqual({ sp: sp.name, f: f.name, text: want });
      }
    }
  });
});
