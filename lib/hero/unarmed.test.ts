import { describe, expect, it } from "vitest";
import cardsJson from "./data/cards.json";
import { attackModifier } from "./playData";
import { buildSheet } from "./sheet";
import type { Card, Hero } from "./types";

const slot0 = { id: "slot0", name: "Unarmed", kind: "Close, PHY", trait: "STR", proficient: true, damage: "1" };
const guardian = (loadout0: object = slot0): Hero =>
  ({
    rulesVersion: "1.2.0", startingLevel: 3, imported: true,
    species: { id: "tynnan" }, origin: { id: "privileged" }, career: { id: "ambassador" }, path: { id: "devout", archetypeId: "guardian" },
    traitArray: { STR: -1, AGI: 1, RES: 1, FOR: 2, INT: 0, PRE: 0 },
    choices: { "path:devout.skills": ["Religion", "Coordination"] },
    levelLog: [
      { characterLevel: 2, pathId: "devout", archetypeId: "guardian", picks: [{ optionId: "hp_slot" }, { optionId: "wp_slot" }], cardId: "devout.guardian.with-me" },
      { characterLevel: 3, pathId: "devout", archetypeId: "guardian", picks: [{ optionId: "hp_slot" }, { optionId: "major_threshold" }], cardId: "devout.none.untouchable" },
    ],
    identity: { name: "T", backstory: "", languages: "", notes: "" },
    play: { used: {}, loadout: [loadout0], inventory: [], credits: 0, notes: "", conditions: [] },
  }) as unknown as Hero;

describe("unarmed attacks from features", () => {
  const cards = cardsJson as unknown as Card[];
  it("Shon-Ju: a Guardian's unarmed attack uses Faith and the Devout die", () => {
    const s = buildSheet(guardian(), cards);
    const u = s.loadout[0];
    expect(u.trait).toBe("FOR");
    expect(u.damage).toBe("1d4");
    const mods = Object.fromEntries(s.traits.map((t) => [t.trait, t.modifier])) as Record<"FOR", number>;
    expect(attackModifier(u as never, mods as never, 2)).toBe(4);
  });
  it("keeps an unarmed attack the player changed", () => {
    expect(buildSheet(guardian({ ...slot0, damage: "1d6" }), cards).loadout[0].trait).toBe("STR");
  });
});
