import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { groupStore } from "./store";
import { applyMigrations, listMigrations, type Executor } from "../migrate";
import { addMarker, moveToken, removeMarker, tokensForScene } from "./tokens";

const executor = (db: PGlite): Executor => ({
  run: async (sql) => {
    await db.exec(sql);
  },
  all: async (sql, params) => (await db.query(sql, params)).rows as Record<string, unknown>[],
});

const GM = "00000000-0000-0000-0000-00000000000a";
const P1 = "00000000-0000-0000-0000-00000000000b";
const P2 = "00000000-0000-0000-0000-00000000000c";

async function setup() {
  const db = new PGlite();
  await db.exec("create table players (id text primary key, name text); create table characters (id text primary key, player_id text references players(id) on delete cascade, name text); create table despair (adventure text primary key, value int not null default 0 check (value between 0 and 12), updated_at timestamptz not null default now());");
  await applyMigrations(executor(db), await listMigrations());
  const run = <T,>(fn: (x: Executor) => Promise<T>) => fn(executor(db));
  const gs = groupStore(run);
  const gid = await gs.create(GM, { title: "G", year: 19, era: "BBY", blurb: "", vttUrl: "" });
  const aid = (await gs.createAdventure(gid, GM, { title: "A", year: 19, era: "BBY", blurb: "", vttUrl: "", active: true })) as string;
  const a = { id: aid };
  for (const [id, owner, name, portrait] of [["u-1", P1, "Kess", "/portraits/kess.png"], ["u-2", P2, "Rodd", null]] as const) {
    await db.query("insert into v2.heroes (id, owner_id, name, hero, tracker) values ($1, $2, $3, $4, '{}')", [id, owner, name, JSON.stringify(portrait ? { identity: { portrait } } : {})]);
    await db.query("insert into v2.adventure_heroes (adventure_id, hero_id) values ($1, $2)", [a.id, id]);
  }
  const s = (await db.query("insert into v2.scenes (adventure_id, name, start_x, start_y) values ($1, 'Hangar', 300, 400) returning id", [a.id])).rows[0] as { id: string };
  return { db, run, aid: a.id, sid: s.id };
}

describe("scene tokens", () => {
  it("gives each active Hero a token at the start point, once, with their portrait", async () => {
    const { run, aid, sid } = await setup();
    const first = await tokensForScene(aid, sid, GM, true, run);
    expect(first.map((t) => [t.label, t.x, t.y, t.portrait])).toEqual([["Kess", 300, 400, "/portraits/kess.png"], ["Rodd", 380, 400, null]]);
    expect(await tokensForScene(aid, sid, GM, true, run)).toHaveLength(2);
  });

  it("lets a player move only their own Hero, and the Games Master anything", async () => {
    const { run, aid, sid } = await setup();
    const [kess, rodd] = await tokensForScene(aid, sid, P1, false, run);
    expect([kess.canMove, rodd.canMove]).toEqual([true, false]);
    expect(await moveToken(aid, kess.id, P1, false, 10, 20, run)).toBe(true);
    expect(await moveToken(aid, rodd.id, P1, false, 10, 20, run)).toBe(false);
    expect(await moveToken(aid, rodd.id, GM, true, 55, 66, run)).toBe(true);
    const after = await tokensForScene(aid, sid, GM, true, run);
    expect(after.map((t) => [t.x, t.y])).toEqual([[10, 20], [55, 66]]);
  });

  it("adds and removes markers for the Games Master, and never removes a Hero token", async () => {
    const { run, aid, sid } = await setup();
    expect(await addMarker(aid, sid, "Droid", "#d84a4a", run)).toBe(true);
    expect(await addMarker(aid, "00000000-0000-0000-0000-0000000000ff", "x", "#d84a4a", run)).toBe(false);
    const tokens = await tokensForScene(aid, sid, P1, false, run);
    const marker = tokens.find((t) => t.kind === "marker")!;
    expect(marker.canMove).toBe(false);
    expect(await removeMarker(aid, tokens.find((t) => t.kind === "hero")!.id, run)).toBe(false);
    expect(await removeMarker(aid, marker.id, run)).toBe(true);
  });

  it("hides the token of a Hero who is no longer active", async () => {
    const { db, run, aid, sid } = await setup();
    await tokensForScene(aid, sid, GM, true, run);
    await db.query("update v2.adventure_heroes set active = false where hero_id = 'u-2'");
    expect((await tokensForScene(aid, sid, GM, true, run)).map((t) => t.label)).toEqual(["Kess"]);
  });
});
