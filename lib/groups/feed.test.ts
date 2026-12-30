import { describe, expect, it } from "vitest";
import { cleanRollFact, present } from "./feed";

const hero = { name: "Dago Lomek", owner: "acct-me" };

describe("cleanRollFact", () => {
  it("keeps a roll's facts and names the Hero itself", () => {
    const f = cleanRollFact({ kind: "roll_landed", hero: { name: "Someone Else" }, what: "attack", tone: "balance", total: 24, die: 9 }, hero);
    expect(f).toMatchObject({ kind: "roll_landed", hero, what: "attack", tone: "balance", total: 24 });
  });
  it("refuses numbers out of range, unknown kinds and missing facts", () => {
    expect(cleanRollFact({ kind: "roll_landed", what: "attack", tone: "balance", total: 99999 }, hero)).toBeNull();
    expect(cleanRollFact({ kind: "roll_landed", what: "attack", crit: "minor", die: 13 }, hero)).toBeNull();
    expect(cleanRollFact({ kind: "adversary_attack", adversary: { name: "x" } }, hero)).toBeNull();
    expect(cleanRollFact({ kind: "damage", amount: 5 }, hero)).toBeNull();
    expect(cleanRollFact("nope", hero)).toBeNull();
  });
  it("keeps only the change fields it knows", () => {
    const f = cleanRollFact({ kind: "roll_settled", what: "Stealth", tone: "despair", total: 18, success: true, change: { willpower: 99, despair: 1, freeMove: true, evil: "x" } }, hero);
    expect(f).toMatchObject({ success: true, change: { despair: 1, freeMove: true } });
    expect((f as { change: object }).change).not.toHaveProperty("evil");
    expect((f as { change: { willpower?: number } }).change.willpower).toBeUndefined();
  });
  it("limits the length of labels", () => {
    const f = cleanRollFact({ kind: "damage", amount: 3, weapon: "x".repeat(500) }, hero) as { weapon: string };
    expect(f.weapon.length).toBe(60);
  });
});

describe("present", () => {
  const row = { id: 7, at: "2026-12-30T10:00:00Z", kind: "roll", data: { key: "r1", step: 2, avatar: "/portraits/a.png", hero: { name: "Dago Lomek", owner: "acct-me" }, fact: { kind: "roll_settled", what: "attack", tone: "balance", total: 24, success: true, change: { willpower: -1 } } } };
  it("words one entry for the viewer, as 'you' for their own Hero", () => {
    expect(present(row, "acct-me", false)?.title).toBe("You made an attack roll");
    expect(present(row, "acct-other", false)?.title).toBe("Dago Lomek made an attack roll");
    expect(present(row, "acct-me", true)?.title).toBe("Dago Lomek made an attack roll");
    expect(present(row, "x", false)).toMatchObject({ key: "r1", step: 2, avatar: "/portraits/a.png", notify: true });
  });
  it("older plain lines are for the roll feed only", () => {
    const e = present({ id: 3, at: "2026-12-30T10:00:00Z", kind: "roll", data: { name: "Gary", text: "Athletics 14" } }, "x", false);
    expect(e).toMatchObject({ notify: false, title: "Gary: Athletics 14" });
    expect(present({ id: 4, at: "2026-12-30T10:00:00Z", kind: "scene", data: {} }, "x", false)).toBeNull();
  });
});
