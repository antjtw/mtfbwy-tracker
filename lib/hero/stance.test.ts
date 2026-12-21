import { describe, expect, it } from "vitest";
import bundled from "./data/cards.json";
import { emptyHero } from "./engine";
import { buildSheet } from "./sheet";
import { withStates } from "./effectsApply";

const CARDS = bundled as unknown as Parameters<typeof buildSheet>[1];

describe("stances", () => {
  it("Battle harmony gives +2 attack in the aggressive stance and +2 Evasion in the defensive one", () => {
    const h = emptyHero();
    h.species = { id: "human" };
    h.origin = { id: "addict" };
    h.path = { id: "sentinel", archetypeId: "striker" };
    h.career = { id: "crime-lord" };
    h.levelLog = [{ characterLevel: 2, pathId: "sentinel", archetypeId: "striker", cardId: "sentinel.none.battle-harmony", picks: [{ optionId: "hp_slot" }, { optionId: "wp_slot" }] }];
    const s = buildSheet(h, CARDS);
    expect(withStates(0, s.effects, "attack", [])).toBe(0);
    expect(withStates(0, s.effects, "attack", ["stance:aggressive"])).toBe(2);
    expect(withStates(s.evasion, s.effects, "evasion", ["stance:defensive"])).toBe(s.evasion + 2);
  });
});
