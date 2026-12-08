import { describe, expect, it } from "vitest";
import { CAREERS } from "./data/careers";
import { ORIGINS } from "./data/origins";
import { careerSource, originSource } from "./data/entrySource";
import { CAREER_GROUP, ORIGIN_GROUP } from "./data/pickInfo";
import { CAREER_BLURBS, ORIGIN_BLURBS } from "./data/blurbs";
import { CAREER_FEATURES, ORIGIN_FEATURES } from "./data/features";

describe("origins and careers match the rulebook text", () => {
  it("has a rulebook entry for every origin and career", () => {
    expect(ORIGINS.filter((o) => !originSource(o.id)).map((o) => o.name)).toEqual([]);
    expect(CAREERS.filter((c) => !careerSource(c.id)).map((c) => c.name)).toEqual([]);
  });

  it("takes each one's book from its Included in line", () => {
    expect(ORIGIN_GROUP["optimist"]).toBe("Allies and adversaries");
    expect(ORIGIN_GROUP["abandoned"]).toBe("Core rules");
    expect(CAREER_GROUP["gladiator"]).toBe("Luthen Rael’s antiques and objects of interest");
    expect(CAREER_GROUP["pod-racer"]).toBe("B. Clandis and V. Khargon’s Unlikely Intergalactic Collection");
    expect(CAREER_GROUP["pilot"]).toBe("Core rules");
  });

  it("shows the rulebook's wording for abilities, with house typography", () => {
    const clean = (t: string) => t.replace(/\s—\s/g, ", ").replace(/(\w)'(\w)/g, "$1’$2");
    for (const [list, src, features] of [[ORIGINS, originSource, ORIGIN_FEATURES], [CAREERS, careerSource, CAREER_FEATURES]] as const) {
      for (const o of list) {
        const e = src(o.id)!;
        const want = new Map(e.features.map((f) => [f.name.trim().toLowerCase(), clean(f.text)]));
        for (const f of features[o.id] ?? []) {
          const text = want.get(f.name.trim().toLowerCase());
          if (text) expect({ o: o.name, f: f.name, text: f.text }).toEqual({ o: o.name, f: f.name, text });
        }
      }
    }
  });

  it("has a blurb for each origin and career", () => {
    for (const o of ORIGINS) expect(ORIGIN_BLURBS[o.id] || originSource(o.id)?.blurb).toBeTruthy();
    for (const c of CAREERS) expect(CAREER_BLURBS[c.id]).toBeTruthy();
  });
});
