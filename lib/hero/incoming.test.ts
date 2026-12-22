import { describe, expect, it } from "vitest";
import { attackResult, damageResult, evasionMoves, markLine, severityOf } from "./incoming";

const t = { minor: 2, major: 6, severe: 12, massive: 24 };

describe("incoming attack", () => {
  it("compares the attack with Evasion and updates as trigger moves are chosen", () => {
    const moves = evasionMoves({ STR: 1, FOR: 3 });
    expect(attackResult(17, 14, []).hits).toBe(true);
    const evade = attackResult(17, 14, [moves[0]]);
    expect(evade).toMatchObject({ evasion: 17, hits: true, willpower: 1 });
    const more = attackResult(17, 14, [moves[0], moves[1]]);
    expect(more).toMatchObject({ evasion: 20, hits: false, willpower: 2 });
    expect(moves[1].bonus).toBe(3); // Block uses the better of STR and FOR
    expect(attackResult(17, 14, [moves[2]]).willpower).toBe(2);
  });
});

describe("incoming damage", () => {
  it("finds the threshold the damage reaches", () => {
    expect(severityOf(1, t)).toEqual({ severity: "none", slots: 0 });
    expect(severityOf(2, t)).toEqual({ severity: "minor", slots: 1 });
    expect(severityOf(7, t)).toEqual({ severity: "major", slots: 2 });
    expect(severityOf(12, t)).toEqual({ severity: "severe", slots: 3 });
    expect(severityOf(24, t)).toEqual({ severity: "massive", slots: 4 });
    expect(severityOf(48, t).severity).toBe("death");
  });
  it("halves for resistance, then reductions, then armour last", () => {
    const r = damageResult({ damage: 15, resist: true, reduction: 2, armour: 1 }, t);
    expect(r).toMatchObject({ afterResist: 7, afterReduction: 5, final: 4, severity: "minor", slots: 1 });
    expect(markLine(2, "major")).toBe("Mark 2 Hit Point slots (Major)");
    expect(markLine(1, "minor")).toBe("Mark 1 Hit Point slot (Minor)");
    expect(markLine(0, "none")).toContain("below the Minor threshold");
  });
  it("never goes below zero", () => {
    expect(damageResult({ damage: 2, resist: false, reduction: 5, armour: 3 }, t).final).toBe(0);
  });
});

import { damageMoves, dropTier } from "./incoming";
describe("damage trigger moves", () => {
  const t = { minor: 5, major: 10, severe: 15, massive: 20 };
  it("drops a threshold", () => {
    expect(dropTier(16, t)).toBe(14);
    expect(dropTier(22, t)).toBe(19);
    expect(dropTier(45, t)).toBe(20);
    expect(dropTier(3, t)).toBe(3);
    expect(damageResult({ damage: 16, resist: false, reduction: 0, armour: 0, tiersDown: 1 }, t).severity).toBe("major");
    expect(damageResult({ damage: 16, resist: false, reduction: 0, armour: 2, tiersDown: 1 }, t).final).toBe(12);
  });
  it("offers only what the Hero has", () => {
    const have = new Set(["Stand firm", "Slip the blade"]);
    expect(damageMoves((n) => have.has(n)).map((m) => m.id)).toEqual(["standfirm", "slip"]);
  });
});

describe("a Dying Hero's damage", () => {
  it("is marked on Willpower", () => {
    expect(markLine(2, "major", true)).toBe("Mark 2 Willpower slots (Major), on Willpower because you are Dying");
    expect(markLine(2, "major")).toBe("Mark 2 Hit Point slots (Major)");
  });
});
