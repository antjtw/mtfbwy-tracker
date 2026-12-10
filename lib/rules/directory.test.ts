import { describe, expect, it } from "vitest";
import { countSections, partIndex, partsOf, RULES } from "./data";
import { CARDS, INTRO_ID, MORE_IDS } from "./directory";

describe("rules directory", () => {
  const ids = partsOf().map((p) => p.id);
  it("has a part for the introduction, each card and the extras", () => {
    for (const id of [INTRO_ID, ...CARDS.map((c) => c.id), ...MORE_IDS]) expect(ids).toContain(id);
  });
  it("finds the part every section sits in", () => {
    const index = partIndex();
    expect(index["creating-a-hero"]).toBe("creating-a-hero");
    const hero = RULES.sections.find((s) => s.id === "creating-a-hero")!;
    expect(index[hero.children[0].id]).toBe("creating-a-hero");
    expect(countSections(hero)).toBeGreaterThan(8);
  });
});
