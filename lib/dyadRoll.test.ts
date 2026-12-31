import { describe, expect, it } from "vitest";
import { CRIT_FAILURE_TABLE, critFailureRow } from "./critFailureTable";
import { criticalDamage, damageText, effectsOf, KINDS, resolveRoll, resolveWithExtras, RESULT_HELP, settle } from "./dyad";

describe("extra amounts (path die, Defiant)", () => {
  it("raise the total but not the tone", () => {
    const base = resolveRoll({ balance: 8, despair: 9, modifier: 7 });
    const more = resolveWithExtras({ balance: 8, despair: 9, modifier: 7 }, [3]);
    expect(more.total).toBe(base.total + 3);
    expect(more.tone).toBe(base.tone);
    expect(more.pending).toBe(true);
  });
  it("leave matching dice critical", () => {
    expect(resolveWithExtras({ balance: 5, despair: 5 }, [4]).kind).toBe(KINDS.MINOR_CRIT_SUCCESS);
    expect(resolveWithExtras({ balance: 1, despair: 1 }, [4]).kind).toBe(KINDS.MAJOR_CRIT_FAILURE);
  });
  it("mark no Willpower or Despair until the result is settled by the caller", () => {
    const out = resolveWithExtras({ balance: 3, despair: 9 }, [4]);
    expect(out.pending).toBe(true);
    expect(out.effects).toBeNull();
  });
});

describe("what each answer does", () => {
  it("has words that match EFFECTS", () => {
    const pend = (b: number, d: number) => resolveRoll({ balance: b, despair: d });
    const text = (kind: keyof typeof RESULT_HELP) => {
      const e = effectsOf(kind);
      return [e.willpower.op, e.willpower.amount, e.gmDespair, !!e.gmFreeMove, e.focusToGM].join("|");
    };
    expect(text("success_with_balance")).toBe("clear|1|0|false|false");
    expect(RESULT_HELP.success_with_balance).toMatch(/clear 1 Willpower.*keep the Focus/);
    expect(text("failure_with_balance")).toBe("clear|1|0|false|true");
    expect(RESULT_HELP.failure_with_balance).toMatch(/clear 1 Willpower.*shifts to the GM/);
    expect(text("success_with_despair")).toBe("none|0|1|true|false");
    expect(RESULT_HELP.success_with_despair).toMatch(/gains a Despair.*free GM move/);
    expect(text("failure_with_despair")).toBe("mark|1|1|false|true");
    expect(RESULT_HELP.failure_with_despair).toMatch(/mark off 1 Willpower/);
    expect(settle(pend(9, 3), true).kind).toBe("success_with_balance");
  });
});

describe("critical damage", () => {
  it("1d8+2 is 2d8+4 on a minor critical and 20 on a major one", () => {
    const spec = { dice: { 8: 1 }, flat: 2 };
    expect(criticalDamage(spec, "minor")).toMatchObject({ dice: { 8: 2 }, flat: 4, fixed: null });
    expect(damageText({ dice: criticalDamage(spec, "minor").dice, flat: 4 })).toBe("2d8+4");
    expect(criticalDamage(spec, "major").fixed).toBe(20);
  });
  it("copes with no flat bonus and with two kinds of dice", () => {
    expect(criticalDamage({ dice: { 6: 2 }, flat: 0 }, "minor")).toMatchObject({ dice: { 6: 4 }, flat: 0 });
    expect(criticalDamage({ dice: { 6: 1, 4: 1 }, flat: 1 }, "major").fixed).toBe((6 + 4) * 2 + 2);
  });
  it("doubles Fury damage on both criticals, and never a proficiency bonus", () => {
    const spec = { dice: { 8: 1 }, flat: 2, bonuses: [{ name: "Fury damage", amount: 3 }] };
    expect(criticalDamage(spec, "minor").bonuses).toEqual([{ name: "Fury damage", amount: 6 }]);
    expect(criticalDamage(spec, "major").fixed).toBe(16 + 4 + 6);
    expect(criticalDamage(spec, "none").bonuses).toEqual([{ name: "Fury damage", amount: 3 }]);
  });
});

describe("critical failure table", () => {
  it("has one row for each number from 1 to 20, with a full stop on show", () => {
    for (let n = 1; n <= 20; n++) {
      expect(CRIT_FAILURE_TABLE[n], String(n)).toBeTruthy();
      expect(critFailureRow(n).endsWith(".")).toBe(true);
    }
    expect(CRIT_FAILURE_TABLE[20]).toBe("Nothing happens, count yourself lucky");
  });
});
