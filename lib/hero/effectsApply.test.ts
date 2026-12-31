import { describe, expect, it } from "vitest";
import cardsJson from "./data/cards.json";
import { withStates } from "./effectsApply";
import { buildSheet } from "./sheet";
import type { Card, Hero } from "./types";

const cards = cardsJson as unknown as Card[];
const guardian = {
  rulesVersion: "1.2.0", startingLevel: 3, imported: true,
  species: { id: "tynnan" }, origin: { id: "privileged" }, career: { id: "ambassador" }, path: { id: "devout", archetypeId: "guardian" },
  traitArray: { STR: -1, AGI: 1, RES: 1, FOR: 2, INT: 0, PRE: 0 },
  choices: { "path:devout.skills": ["Religion", "Coordination"] },
  levelLog: [
    { characterLevel: 2, pathId: "devout", archetypeId: "guardian", picks: [{ optionId: "hp_slot" }, { optionId: "wp_slot" }], cardId: "devout.guardian.with-me" },
    { characterLevel: 3, pathId: "devout", archetypeId: "guardian", picks: [{ optionId: "hp_slot" }, { optionId: "major_threshold" }], cardId: "devout.none.untouchable" },
  ],
  identity: { name: "T", backstory: "", languages: "", notes: "" },
} as unknown as Hero;

describe("effects on the sheet", () => {
  it("Untouchable adds Faith to Evasion and shows in the breakdown", () => {
    const withCard = buildSheet(guardian, cards);
    const without = buildSheet({ ...guardian, levelLog: guardian.levelLog.slice(0, 1) }, cards);
    expect(withCard.evasion - without.evasion).toBe(2);
    expect(withCard.ledgers.evasion.some((r) => r.source === "Untouchable" && r.amount === 2)).toBe(true);
  });
  it("state rows wait for their state", () => {
    const s = buildSheet({ ...guardian, path: { id: "marauder", archetypeId: "ravager" }, levelLog: [] } as unknown as Hero, cards);
    const fury = s.effects.find((r) => r.state === "fury" && r.target === "evasion");
    expect(fury?.amount).toBe(-2);
    expect(withStates(s.evasion, s.effects, "evasion", [])).toBe(s.evasion);
    expect(withStates(s.evasion, s.effects, "evasion", ["fury"])).toBe(s.evasion - 2);
  });
});

describe("an ability that always applies is counted once", () => {
  it("Untouchable is in the sheet's Evasion and the tile does not add it again", () => {
    const s = buildSheet(guardian, cards);
    const always = s.effects.filter((r) => r.target === "evasion" && !r.state);
    expect(always.some((r) => r.source === "Untouchable")).toBe(true);
    // The ledger on the Breakdown page and the tile agree
    expect(s.ledgers.evasion.reduce((n, r) => n + r.amount, 0)).toBe(s.evasion);
    expect(withStates(s.evasion, s.effects, "evasion", [])).toBe(s.evasion);
  });
});
