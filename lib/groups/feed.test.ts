import { describe, expect, it } from "vitest";
import { cleanRollFact, isAdventureMember, present } from "./feed";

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
    // The tabletop's own lines (scenes, conditions, Despair set by hand, the GM's Armour marks) are plain text for the roll feed too
    expect(present({ id: 4, at: "2026-12-30T10:00:00Z", kind: "scene", data: {} }, "x", false)).toMatchObject({ notify: false, title: "Games Master cleared the scene" });
    expect(present({ id: 5, at: "2026-12-30T10:00:00Z", kind: "despair", data: { source: "gm", value: 4 } }, "x", false)).toMatchObject({ notify: false, title: "Games Master set Despair to 4" });
    expect(present({ id: 6, at: "2026-12-30T10:00:00Z", kind: "mystery", data: {} }, "x", false)).toBeNull();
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

describe("what the owner is told, and Willpower ticks", () => {
  const T0 = Date.parse("2026-12-30T10:00:00Z");
  const v = (id: number, ms: number, from: number, to: number, extra: object = {}): Row => ({ id, at: new Date(T0 + ms).toISOString(), kind: "vitals", data: { hero: { id: "h1", name: "Dago Lomek", owner: "acct-me" }, avatar: null, field: "hp_used", from, to, max: 8, ...extra } });
  it("a damage level names the hit when it was one press", () => {
    const [e] = joinVitals([v(1, 0, 0, 3, { level: "severe" })], T0 + 9000, true).map((r) => present(r, "x", false));
    expect(e!.title).toBe("Dago Lomek took severe damage");
    const two = joinVitals([v(1, 0, 0, 1, { level: "minor" }), v(2, 300, 1, 4, { level: "severe" })], T0 + 9000, true).map((r) => present(r, "x", false));
    expect(two[0]!.title).toBe("Dago Lomek took damage");
  });
  it("Willpower ticks are joined apart from Hit Points", () => {
    const rows = [v(1, 0, 0, 1), v(2, 200, 0, 1, { field: "wp_used" }), v(3, 400, 1, 2, { field: "wp_used" })];
    const out = joinVitals(rows, T0 + 9000, true).map((r) => present(r, "x", false));
    expect(out.map((e) => e!.title)).toEqual(["Dago Lomek took damage", "Dago Lomek marked Willpower"]);
    expect(out[1]!.body.map((p) => p.text).join("")).toBe("They marked 2 Willpower slots. They have 6 left.");
  });
  it("the owner is not told afterwards about their own rolls and changes, but the log keeps them", () => {
    const roll = { id: 7, at: "2026-12-30T10:00:00Z", kind: "roll", data: { key: "r1", step: 1, hero: { name: "Dago", owner: "acct-me" }, fact: { kind: "roll_landed", what: "attack", tone: "balance", total: 5 } } };
    expect(present(roll, "acct-me", false)).toMatchObject({ notify: false, title: "You made an attack roll" });
    expect(present(roll, "other", false)?.notify).toBe(true);
    const ev = { ...roll, kind: "event", data: { key: "e1", step: 1, hero: { name: "Dago", owner: "acct-me" }, fact: { kind: "fury_begins" } } };
    expect(present(ev, "acct-me", false)).toMatchObject({ notify: false, title: "You have entered Fury!" });
    expect(present(ev, "other", false)?.notify).toBe(true);
  });
});

describe("who may read an adventure's feed", () => {
  const ask = async (rows: unknown[]) => {
    let sql = "";
    let args: unknown[] = [];
    const run = (async (f: (x: { all: (q: string, a: unknown[]) => Promise<unknown[]> }) => unknown) => f({ all: async (q, a) => { sql = q; args = a; return rows; } })) as never;
    const ok = await isAdventureMember("adv-1", "user-1", run);
    return { ok, sql, args };
  };
  it("asks about the adventure itself: its Games Master, or an active Hero of theirs in it", async () => {
    const { ok, sql, args } = await ask([{ ok: 1 }]);
    expect(ok).toBe(true);
    expect(args).toEqual(["adv-1", "user-1"]);
    expect(sql).toMatch(/a\.gm_id = \$2/);
    expect(sql).toMatch(/adventure_heroes/);
    expect(sql).toMatch(/ah\.active/);
    expect(sql).toMatch(/h\.owner_id = \$2/);
  });
  it("never counts being in the group", async () => {
    const { sql } = await ask([]);
    expect(sql).not.toMatch(/group_members/);
    expect((await ask([])).ok).toBe(false);
  });
});

describe("a change made by someone else", () => {
  const row = (by?: string) => ({ id: 3, at: "2026-12-31T10:00:00Z", kind: "event", data: { key: "e1", step: 1, ...(by ? { by } : {}), hero: { name: "Dago Lomek", owner: "acct-hero" }, fact: { kind: "fury_begins" } } });
  it("is told to the Hero's owner as 'You', and not to the person who made it", () => {
    expect(present(row("acct-gm"), "acct-hero", false)).toMatchObject({ notify: true, title: "You have entered Fury!" });
    expect(present(row("acct-gm"), "acct-gm", false)?.notify).toBe(false);
    expect(present(row("acct-gm"), "acct-other", false)?.notify).toBe(true);
  });
  it("still says nothing to the owner about their own change", () => {
    expect(present(row(), "acct-hero", false)?.notify).toBe(false);
  });
});
