import { describe, expect, it } from "vitest";
import bundled from "./data/cards.json";
import { emptyHero } from "./engine";
import { buildSheet } from "./sheet";

const CARDS = bundled as unknown as Parameters<typeof buildSheet>[1];

describe("damage dice from abilities", () => {
  it("gives a Berserker Savage Fury's 1d6 on melee damage, only while Furious", () => {
    const h = emptyHero();
    h.species = { id: "human" };
    h.origin = { id: "addict" };
    h.path = { id: "marauder", archetypeId: "berserker" };
    h.career = { id: "crime-lord" };
    const before = buildSheet(h, CARDS);
    expect(before.damageBonuses.find((b) => b.source === "Savage Fury")).toBeUndefined(); // arrives at level 5
    h.levelLog = [2, 3, 4, 5].map((characterLevel) => ({ characterLevel, pathId: "marauder", archetypeId: "berserker", picks: [{ optionId: "hp_slot" }, { optionId: "wp_slot" }] }));
    const s = buildSheet(h, CARDS);
    const savage = s.damageBonuses.find((b) => b.source === "Savage Fury");
    expect(savage).toMatchObject({ dice: "1d6", scope: "melee", state: "fury" });
  });
});
