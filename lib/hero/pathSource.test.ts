import { describe, expect, it } from "vitest";
import { PATHS } from "./data/paths";
import { ARCHETYPE_FEATURES } from "./data/archetypeFeatures";
import { SOURCE_PATHS, pathSource } from "./data/pathSource";
import { TRAIT_NAMES } from "./types";

describe("paths and archetypes match the rulebook text", () => {
  it("has a rulebook entry for every path, and the same archetypes", () => {
    expect(PATHS.filter((p) => !pathSource(p.id)).map((p) => p.name)).toEqual([]);
    for (const p of PATHS) {
      const src = pathSource(p.id)!;
      expect({ path: p.name, archetypes: p.archetypes.map((a) => a.name).sort() }).toEqual({ path: p.name, archetypes: src.archetypes.map((a) => a.name).sort() });
    }
  });

  it("marks the same archetypes as unavailable", () => {
    for (const p of PATHS) for (const a of pathSource(p.id)!.archetypes) {
      const mine = p.archetypes.find((x) => x.name === a.name)!;
      expect({ path: p.name, archetype: a.name, locked: mine.locked }).toEqual({ path: p.name, archetype: a.name, locked: !a.available });
    }
  });

  it("gives each available archetype features at levels 1, 5 and 9", () => {
    for (const p of SOURCE_PATHS) for (const a of p.archetypes.filter((x) => x.available)) {
      expect({ archetype: `${p.id}/${a.id}`, levels: a.features.map((f) => f.level) }).toEqual({ archetype: `${p.id}/${a.id}`, levels: [1, 5, 9] });
      expect(ARCHETYPE_FEATURES[`${p.id}/${a.id}`].map((f) => f.text)).toEqual(a.features.map((f) => f.text));
    }
  });

  it("agrees on skill choices and saving roll proficiencies", () => {
    for (const p of PATHS) {
      const bonuses = pathSource(p.id)!.bonuses.join("\n").toLowerCase();
      const skills = bonuses.match(/choose 2 from ([^\n]+)/)?.[1] ?? "";
      for (const s of p.skillOptions) expect({ path: p.name, skill: s, listed: skills.includes(s.toLowerCase()) }).toEqual({ path: p.name, skill: s, listed: true });
      expect(skills.split(/,| and /).map((x) => x.trim()).filter(Boolean)).toHaveLength(p.skillOptions.length);
      const saves = bonuses.match(/saving roll proficienc(?:y|ies):([^\n]+)/)?.[1] ?? "";
      for (const t of p.saves) expect({ path: p.name, save: t, listed: saves.includes(TRAIT_NAMES[t].toLowerCase()) }).toEqual({ path: p.name, save: t, listed: true });
    }
  });
});
