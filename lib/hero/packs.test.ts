import { describe, expect, it } from "vitest";
import { BASE_PACK, PACKS, enabledPacks, speciesAllowed } from "./packs";
import { SPECIES } from "./data";

describe("content packs", () => {
  it("lists the base rules first and every add-on book after it", () => {
    expect(PACKS[0]).toMatchObject({ name: "Core rules", base: true });
    expect(PACKS.slice(1).every((p) => !p.base)).toBe(true);
    expect(new Set(PACKS.map((p) => p.id)).size).toBe(PACKS.length);
  });

  it("always has the base rules on, and only the add-ons an account has been given", () => {
    expect([...enabledPacks({})]).toEqual([BASE_PACK]);
    const droids = PACKS.find((p) => p.name === "The Essential Guide to Droids")!;
    expect(enabledPacks({ [droids.id]: true }).has(droids.id)).toBe(true);
    expect(enabledPacks({ [droids.id]: false }).has(droids.id)).toBe(false);
    expect(enabledPacks({ [BASE_PACK]: false }).has(BASE_PACK)).toBe(true); // can't switch the base off
    expect(enabledPacks({ nonsense: true }).has("nonsense")).toBe(false);
  });

  it("allows core species by default and add-on species only with their pack", () => {
    const none = enabledPacks({});
    expect(speciesAllowed("human", none)).toBe(true);
    const clawdite = SPECIES.find((s) => s.name === "Clawdite")!;
    expect(speciesAllowed(clawdite.id, none)).toBe(false);
    const collection = PACKS.find((p) => p.name.startsWith("B. Clandis"))!;
    expect(speciesAllowed(clawdite.id, enabledPacks({ [collection.id]: true }))).toBe(true);
    expect(speciesAllowed("not-a-species", none)).toBe(false);
  });
});

import { careerAllowed, originAllowed, packProblems, pathAllowed } from "./packs";
import { CAREERS, ORIGINS } from "./data";
import { CAREER_GROUP, ORIGIN_GROUP } from "./data/pickInfo";
import { PATHS } from "./data";
import { pathSource } from "./data/pathSource";
import { emptyHero } from "./engine";

describe("content packs for origins, careers and paths", () => {
  const core = enabledPacks({});

  it("shows only core rules content by default", () => {
    for (const o of ORIGINS) expect(originAllowed(o.id, core), o.name).toBe(ORIGIN_GROUP[o.id] === "Core rules");
    for (const c of CAREERS) expect(careerAllowed(c.id, core), c.name).toBe(CAREER_GROUP[c.id] === "Core rules");
    for (const p of PATHS) expect(pathAllowed(p.id, core), p.name).toBe((pathSource(p.id)?.book || "Core rules") === "Core rules");
    expect(ORIGINS.some((o) => !originAllowed(o.id, core))).toBe(true); // there is add-on content to hide
    expect(CAREERS.some((c) => !careerAllowed(c.id, core))).toBe(true);
  });

  it("opens an add-on's origins and careers when its pack is on", () => {
    const khargon = PACKS.find((p) => p.name.startsWith("B. Clandis"))!;
    const on = enabledPacks({ [khargon.id]: true });
    const origin = ORIGINS.find((o) => ORIGIN_GROUP[o.id] === khargon.name)!;
    const career = CAREERS.find((c) => CAREER_GROUP[c.id] === khargon.name)!;
    expect(originAllowed(origin.id, core)).toBe(false);
    expect(originAllowed(origin.id, on)).toBe(true);
    expect(careerAllowed(career.id, core)).toBe(false);
    expect(careerAllowed(career.id, on)).toBe(true);
  });

  it("gives the careers with no book yet a pack of their own", () => {
    const atlas = PACKS.find((p) => p.name === "Atlas Dahlia’s Meditations")!;
    expect(atlas.base).toBe(false);
    expect(careerAllowed("meknek", core)).toBe(false);
    expect(careerAllowed("meknek", enabledPacks({ [atlas.id]: true }))).toBe(true);
  });

  it("refuses new choices from packs the account lacks, but lets an existing Hero keep what it has", () => {
    const addOnCareer = CAREERS.find((c) => !careerAllowed(c.id, core))!;
    const h = emptyHero();
    h.career = { id: addOnCareer.id };
    expect(packProblems(h, core)).toHaveLength(1);
    expect(packProblems(h, core, { origin: h.origin, path: h.path, career: { id: addOnCareer.id } })).toEqual([]);
    h.career = { id: "smuggler" };
    expect(packProblems(h, core)).toEqual([]);
  });
});
