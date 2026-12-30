import { describe, expect, it } from "vitest";
import { buildSheet } from "./sheet";
import { emptyHero } from "./engine";
import { rollBonuses } from "./rollBonuses";

const hero = (species: string, career = "labourer") => {
  const h = emptyHero();
  h.species = { id: species };
  h.origin = { id: "everyman" };
  h.path = { id: "wayfarer", archetypeId: "operative" };
  h.career = { id: career };
  h.traitArray = { STR: 2, AGI: 1, RES: 1, FOR: 0, INT: 0, PRE: -1 };
  return h;
};
const kinds = (m?: { effects: { kind: string }[] }) => (m?.effects ?? []).map((e) => e.kind);

describe("plain notes on skills and saving rolls", () => {
  it("gives the P'korian the reroll note on Agility saving rolls and no Advantage", () => {
    const s = buildSheet(hero("pkorian"));
    const agi = s.rollMods.saves.AGI;
    expect(kinds(agi)).toContain("note");
    expect(agi?.effects.find((e) => e.kind === "note")?.text).toMatch(/reroll and use the new result/);
    expect(agi?.advantage).toEqual([]);
    expect(agi?.disadvantage).toEqual([]);
  });

  it("gives the Bith Advantage and no reroll note", () => {
    const s = buildSheet(hero("bith"));
    const all = [...Object.values(s.rollMods.skills), ...Object.values(s.rollMods.saves)];
    expect(all.some((m) => m?.advantage.length)).toBe(true);
    expect(all.flatMap((m) => kinds(m)).includes("note")).toBe(false);
  });

  it("gives a Hero with none of these no notes", () => {
    const s = buildSheet(hero("human"));
    const all = [...Object.values(s.rollMods.skills), ...Object.values(s.rollMods.saves)];
    expect(all.flatMap((m) => kinds(m)).includes("note")).toBe(false);
  });

  it("puts the smuggler's note on Skulduggery, and sends the roller no reminder for it", () => {
    const s = buildSheet(hero("human", "smuggler"));
    const sk = s.rollMods.skills.Skulduggery;
    expect(sk?.effects.find((e) => e.kind === "note")?.source).toBe("Deceptive Charm");
    const b = rollBonuses(sk);
    expect((b.maybe ?? []).some((m) => m.source === "Deceptive Charm")).toBe(false);
    expect((b.advantage ?? []).includes("Deceptive Charm")).toBe(false);
    expect((b.disadvantage ?? []).includes("Deceptive Charm")).toBe(false);
  });
});
