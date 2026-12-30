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

import { joinVitals, type Row } from "./feed";

describe("Hit Point ticks", () => {
  const T0 = Date.parse("2026-12-30T10:00:00Z");
  const tick = (id: number, ms: number, from: number, to: number, hero = "h1"): Row => ({
    id,
    at: new Date(T0 + ms).toISOString(),
    kind: "vitals",
    data: { hero: { id: hero, name: "Dago Lomek", owner: "acct-me" }, avatar: null, field: "hp_used", from, to, max: 8 },
  });
  const words = (rows: Row[], viewer = "x") => rows.map((r) => present(r, viewer, false)).filter(Boolean);

  it("three quick ticks are one event for the difference", () => {
    const out = joinVitals([tick(1, 0, 0, 1), tick(2, 500, 1, 2), tick(3, 1000, 2, 3)], T0 + 10_000, true);
    expect(out).toHaveLength(1);
    const [e] = words(out);
    expect(e).toMatchObject({ key: "vit-1", title: "Dago Lomek took damage", notify: true });
    expect(e!.body.map((p) => p.text).join("")).toBe("They marked 3 Hit Point slots. They have 5 left.");
  });
  it("a tick put back is nothing", () => {
    const out = joinVitals([tick(1, 0, 2, 3), tick(2, 400, 3, 2)], T0 + 10_000, true);
    expect(words(out)).toHaveLength(0);
  });
  it("a run that may still go on is held, and so is everything after it", () => {
    const rows = [tick(1, 0, 0, 1), tick(2, 400, 1, 2)];
    expect(joinVitals(rows, T0 + 1000, true)).toHaveLength(0);
    expect(joinVitals(rows, T0 + 2000, true)).toHaveLength(1);
    const withRoll: Row = { id: 3, at: new Date(T0 + 500).toISOString(), kind: "roll", data: {} };
    expect(joinVitals([tick(1, 0, 0, 1), withRoll], T0 + 700, true)).toHaveLength(0);
  });
  it("ticks a while apart are separate events, and Heroes are kept apart", () => {
    expect(joinVitals([tick(1, 0, 0, 1), tick(2, 5000, 1, 2)], T0 + 20_000, true)).toHaveLength(2);
    expect(joinVitals([tick(1, 0, 0, 1), tick(2, 300, 0, 1, "h2")], T0 + 20_000, true)).toHaveLength(2);
  });
  it("healing reads as recovered, and the owner is not told about their own ticks", () => {
    const out = joinVitals([tick(1, 0, 3, 1)], T0 + 10_000, true);
    expect(words(out)[0]).toMatchObject({ title: "Dago Lomek recovered", notify: true });
    expect(words(out, "acct-me")[0]).toMatchObject({ title: "You recovered", notify: false });
  });
});
