import { describe, expect, it } from "vitest";
import { SPECIES_LANGUAGES } from "./data/languages";
import { SPECIES } from "./data/species";
import { sourceAlias, sourceFor, SOURCE_SPECIES } from "./data/speciesSource";
import { SPECIES_BLURBS } from "./data/blurbs";
import { SPECIES_FEATURES } from "./data/features";

const CODES: Record<string, string> = { strength: "STR", agility: "AGI", resilience: "RES", intelligence: "INT", intellect: "INT", presence: "PRE", force: "FOR" };
/** "Strength (STR) +1" or "Presence +1" */
const TRAIT = /(Strength|Agility|Resilience|Intelligence|Intellect|Presence|Force)(?:\s*\([A-Z]{3}\))?\s*\+(\d)/gi;

describe("species in the builder match the rulebook text", () => {
  const covered = SPECIES.filter((s) => sourceFor(s.id));
  // Half-human takes its numbers and languages from the other half (see halfHuman.test.ts), so the fixed-value checks skip it
  const fixed = covered.filter((s) => s.id !== "half-human");

  it("covers every species", () => {
    expect(SPECIES.filter((s) => !sourceFor(s.id)).map((s) => s.name)).toEqual([]);
  });

  it("has every source species in the builder", () => {
    const ids = new Set(SPECIES.map((s) => sourceAlias(s.id)));
    expect(SOURCE_SPECIES.filter((s) => !ids.has(s.id)).map((s) => s.name)).toEqual([]);
  });

  it("agrees on damage threshold", () => {
    for (const sp of fixed) expect({ name: sp.name, threshold: String(sp.threshold) }).toEqual({ name: sp.name, threshold: sourceFor(sp.id)!.facts["Species Damage Threshold"] });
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

  it("has the same kinds, and their trait increases, as the rulebook", () => {
    const key = (n: string) => n.replace(/\(.*$/, "").toLowerCase().replace(/[^a-z]/g, "");
    const traits = (text: string) => [...text.matchAll(TRAIT)].map((m) => `${CODES[m[1].toLowerCase()]}+${m[2]}`).sort();
    const diffs: string[] = [];
    for (const sp of covered) {
      const kinds = sourceFor(sp.id)!.kinds;
      if (!sp.subspecies || !kinds) continue;
      const mine = sp.subspecies.map((k) => key(k.name));
      const theirs = kinds.options.map((k) => key(k.name));
      if (mine.join() !== theirs.join()) diffs.push(`${sp.name} kinds: ${mine.join("/")} vs ${theirs.join("/")}`);
      for (const k of sp.subspecies) {
        const o = kinds.options.find((x) => key(x.name) === key(k.name));
        const text = o?.facts?.["Trait increases"] ?? o?.features.find((f) => /trait increase/i.test(f.name))?.text ?? "";
        if (!o || !text || /choose|any/i.test(text)) continue;
        const want = traits(text);
        const have = k.grants.flatMap((g) => (g.type === "trait_increase" ? [`${g.trait}+${g.amount}`] : [])).sort();
        if (want.join() !== have.join()) diffs.push(`${sp.name}/${k.name}: ${have.join(",")} vs ${want.join(",")}`);
      }
    }
    expect(diffs).toEqual([]);
  });

  it("lists the starting languages the rulebook names", () => {
    const flat = (t: string) => t.toLowerCase().replace(/[’']/g, "'");
    const diffs: string[] = [];
    for (const sp of fixed) {
      const text = flat(sourceFor(sp.id)!.languages);
      const mine = SPECIES_LANGUAGES[sp.name];
      if (!text) continue;
      if (!mine) { diffs.push(`${sp.name}: none listed, rulebook says "${text}"`); continue; }
      // Spellings the rulebook and the language list write differently: Twi-leki / Twi’leki, Shyrriwook / Shyriiwook
      if (sp.name === "Twi’lek" || sp.name === "Wookiee") continue;
      for (const l of [...mine.speaks, ...(mine.understands ?? [])]) if (!text.includes(flat(l).replace(/i$/, ""))) diffs.push(`${sp.name}: ${l} not in "${text}"`);
    }
    expect(diffs).toEqual([]);
  });
});
