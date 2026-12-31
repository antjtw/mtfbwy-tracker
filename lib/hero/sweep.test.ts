import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import cardsJson from "./data/cards.json";
import { withStates } from "./effectsApply";
import { garyWoodland } from "./gary";
import { kevmoJareni } from "./kevmo";
import { buildSheet } from "./sheet";
import type { Card, Hero } from "./types";

const cards = cardsJson as unknown as Card[];
const sum = (rows: { amount: number }[]) => rows.reduce((n, r) => n + r.amount, 0);

// Every Hero we can build here: the two presets, and the ones in the local store when there is one
const store = existsSync(".data/store.json") ? (JSON.parse(readFileSync(".data/store.json", "utf8")).heroes as Record<string, Hero>) : {};
const heroes: [string, Hero][] = [["Kevmo Jareni", kevmoJareni()], ["Gary Woodland", garyWoodland()], ...Object.entries(store)];

describe.each(heroes)("%s: every number is counted once", (_name, hero) => {
  const s = buildSheet(hero, cards);
  it("the Breakdown ledgers add up to the totals on the sheet", () => {
    expect(sum(s.ledgers.evasion), "evasion").toBe(s.evasion);
    expect(sum(s.ledgers.minor), "minor").toBe(s.thresholds.minor);
    expect(sum(s.ledgers.major), "major").toBe(s.thresholds.major);
    expect(sum(s.ledgers.proficiency), "proficiency").toBe(s.proficiencyBonus);
    for (const t of s.traits) expect(sum(s.ledgers.traits[t.trait]), t.trait).toBe(t.modifier);
  });
  it("the tile adds nothing until a state is switched on", () => {
    expect(withStates(s.evasion, s.effects, "evasion", [])).toBe(s.evasion);
    expect(withStates(s.thresholds.major, s.effects, "threshold.major", [])).toBe(s.thresholds.major);
    expect(withStates(s.thresholds.minor, s.effects, "threshold.minor", [])).toBe(s.thresholds.minor);
  });
  it("switching a state on adds exactly its rows", () => {
    for (const st of new Set(s.effects.map((r) => r.state).filter(Boolean) as string[])) {
      const rows = s.effects.filter((r) => r.state === st && r.target === "evasion");
      expect(withStates(s.evasion, s.effects, "evasion", [st])).toBe(s.evasion + sum(rows));
    }
  });
  it("no source appears twice in one ledger", () => {
    for (const [k, rows] of Object.entries({ evasion: s.ledgers.evasion, minor: s.ledgers.minor, major: s.ledgers.major })) {
      const seen = rows.map((r) => `${r.source}`);
      expect(new Set(seen).size, `${k}: ${seen.join(", ")}`).toBe(seen.length);
    }
  });
});
