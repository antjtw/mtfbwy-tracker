import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { applyMigrations, listMigrations, type Executor } from "../migrate";
import { groupStore } from "./store";

const executor = (db: PGlite): Executor => ({
  run: async (sql) => {
    await db.exec(sql);
  },
  all: async (sql, params) => (await db.query(sql, params)).rows as Record<string, unknown>[],
});

async function setup() {
  const db = new PGlite();
  await db.exec("create table players (id text primary key, name text); create table characters (id text primary key, player_id text references players(id) on delete cascade, name text); create table despair (adventure text primary key, value int not null default 0 check (value between 0 and 12), updated_at timestamptz not null default now());");
  await applyMigrations(executor(db), await listMigrations());
  const run = <T,>(fn: (x: Executor) => Promise<T>) => fn(executor(db));
  return { db, run };
}
const GM = "00000000-0000-0000-0000-00000000000a";
const P1 = "00000000-0000-0000-0000-00000000000b";
const P2 = "00000000-0000-0000-0000-00000000000c";
const input = { title: "The Hollow", year: 19, era: "BBY" as const, blurb: "Shadows over the Outer Rim", vttUrl: "" };

describe("adventure groups", () => {
  it("makes the creator the Games Master and lists the group for them only", async () => {
    const { run } = await setup();
    const s = groupStore(run);
    const id = await s.create(GM, input);
    expect((await s.listFor(GM)).map((g) => [g.title, g.role, g.members])).toEqual([["The Hollow", "gm", 1]]);
    expect(await s.listFor(P1)).toEqual([]);
    expect(await s.get(id, P1)).toBeNull();
    expect((await s.get(id, GM))?.members).toHaveLength(1);
  });

  it("lets a player join from the invite code, once, with a Hero of their own", async () => {
    const { db, run } = await setup();
    const s = groupStore(run);
    const id = await s.create(GM, input);
    const code = (await s.get(id, GM))!.inviteCode;
    expect((await s.preview(code))?.title).toBe("The Hollow");
    await db.query("insert into v2.heroes (id, owner_id, name, hero, tracker) values ('u-1', $1, 'Kess', '{}', $2)", [P1, JSON.stringify({ description: "Twi’lek • Sentinel" })]);
    expect(await s.join(code, P1, "u-1")).toEqual({ groupId: id, joined: true });
    expect(await s.join(code, P1, "u-1")).toEqual({ groupId: id, joined: false });
    expect(await s.join("nosuchcode", P2, null)).toBe("no_group");
    const detail = await s.get(id, P1);
    expect(detail?.members.map((m) => [m.role, m.heroName])).toEqual([["gm", null], ["player", "Kess"]]);
  });

  it("only lets you bring a Hero that is yours", async () => {
    const { db, run } = await setup();
    const s = groupStore(run);
    const id = await s.create(GM, input);
    const code = (await s.get(id, GM))!.inviteCode;
    await db.query("insert into v2.heroes (id, owner_id, name, hero, tracker) values ('u-9', $1, 'Theirs', '{}', '{}')", [P2]);
    expect(await s.join(code, P1, "u-9")).toBe("not_your_hero");
    await s.join(code, P1, null);
    expect(await s.setHero(id, P1, "u-9")).toBe("not_your_hero");
    expect(await s.setHero(id, P1, null)).toBe(true);
  });

  it("lets only the Games Master change a group's details", async () => {
    const { run } = await setup();
    const s = groupStore(run);
    const id = await s.create(GM, input);
    const code = (await s.get(id, GM))!.inviteCode;
    await s.join(code, P1, null);
    const next = { title: "The Hollow, Part Two", year: 3, era: "ABY" as const, blurb: "Back to Vael-Ketar", vttUrl: "https://example.com/game" };
    expect(await s.update(id, P1, next)).toBe(false);
    expect(await s.update(id, GM, next)).toBe(true);
    const g = await s.get(id, P1);
    expect([g?.title, g?.year, g?.era, g?.blurb]).toEqual(["The Hollow, Part Two", 3, "ABY", "Back to Vael-Ketar"]);
    expect(g?.inviteCode).toBe(code);
    expect(g?.vttUrl).toBe("https://example.com/game");
  });

  it("lets only the Games Master reset the invite and remove players; the Games Master cannot leave", async () => {
    const { run } = await setup();
    const s = groupStore(run);
    const id = await s.create(GM, input);
    const code = (await s.get(id, GM))!.inviteCode;
    await s.join(code, P1, null);
    expect(await s.resetInvite(id, P1)).toBeNull();
    const fresh = await s.resetInvite(id, GM);
    expect(fresh && fresh !== code).toBe(true);
    expect(await s.join(code, P2, null)).toBe("no_group");
    expect(await s.remove(id, P1, GM)).toBe(false);
    expect(await s.leave(id, GM)).toBe(false);
    expect(await s.remove(id, GM, P1)).toBe(true);
    expect(await s.leave(id, P1)).toBe(false);
  });
});
