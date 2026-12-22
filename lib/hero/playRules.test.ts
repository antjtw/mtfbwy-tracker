import { describe, expect, it } from "vitest";
import { costOf, furyBlocked, furyDamage, furyEndedBy, furyEndsOnHp, payWillpower } from "./playRules";

describe("play rules", () => {
  it("reads up-front costs only", () => {
    expect(costOf("1")).toBe(1);
    expect(costOf("2 (Trigger + 1 additional)")).toBe(2);
    expect(costOf("1 on success")).toBe(0);
    expect(costOf("None")).toBe(0);
    expect(costOf("")).toBe(0);
    expect(costOf(undefined)).toBe(0);
  });
  it("scales Fury damage by level", () => {
    expect([1, 3, 4, 6, 7, 9, 10, 12].map(furyDamage)).toEqual([2, 2, 3, 3, 4, 4, 5, 5]);
  });
  it("doubles Willpower costs when Dying and stops at the last slot", () => {
    expect(payWillpower(2, 7, 1, false)).toEqual({ used: 3, paid: 1, owed: 1 });
    expect(payWillpower(2, 7, 1, true)).toEqual({ used: 4, paid: 2, owed: 2 });
    expect(payWillpower(6, 7, 2, false)).toEqual({ used: 7, paid: 1, owed: 2 });
  });
  it("blocks Fury when it should and ends it on the last Hit Point slot", () => {
    expect(furyBlocked({ dying: true, unconscious: false, hpUsed: 0, hpMax: 7 })).toBe("You are Dying");
    expect(furyBlocked({ dying: false, unconscious: false, hpUsed: 7, hpMax: 7 })).toBe("No Hit Point slots left");
    expect(furyBlocked({ dying: false, unconscious: false, hpUsed: 3, hpMax: 7 })).toBeNull();
    expect(furyEndsOnHp({ hpUsed: 7, hpMax: 7 })).toBe(true);
    expect(furyEndsOnHp({ hpUsed: 6, hpMax: 7 })).toBe(false);
    expect(furyEndsOnHp({ hpUsed: 0, hpMax: 0 })).toBe(false);
  });
});

describe("what ends Fury", () => {
  const none = { deathless: false, juggernaut: false, wpUsed: 0, wpMax: 7 };
  it("Dying or Unconscious, with neither feature", () => {
    expect(furyEndedBy(["dying"], none)).toBe("dying");
    expect(furyEndedBy(["unconscious"], none)).toBe("unconscious");
    expect(furyEndedBy(["prone"], none)).toBeNull();
  });
  it("Deathless Fury carries Dying only", () => {
    expect(furyEndedBy(["dying"], { ...none, deathless: true })).toBeNull();
    expect(furyEndedBy(["unconscious"], { ...none, deathless: true })).toBe("unconscious");
  });
  it("Juggernaut's Resolve carries Unconscious only, on 0 Willpower", () => {
    expect(furyEndedBy(["unconscious"], { ...none, juggernaut: true, wpUsed: 7 })).toBeNull();
    expect(furyEndedBy(["unconscious"], { ...none, juggernaut: true, wpUsed: 3 })).toBe("unconscious");
    expect(furyEndedBy(["dying"], { ...none, juggernaut: true, wpUsed: 7 })).toBe("dying");
  });
});
