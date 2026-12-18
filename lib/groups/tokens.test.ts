import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { groupStore } from "./store";
import { applyMigrations, listMigrations, type Executor } from "../migrate";
import { addMarkers, moveToken, setTokenLook, removeMarker, tokensForScene } from "./tokens";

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
    expect(first.map((t) => [t.label, t.x, t.y, t.portrait])).toEqual([["Kess", 300, 400, "/portraits/kess.png"], ["Rodd", 364, 400, null]]);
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
    expect(await addMarkers(aid, sid, "Droid", "#d84a4a", 1, false, "medium", run)).toBe(true);
    expect(await addMarkers(aid, "00000000-0000-0000-0000-0000000000ff", "x", "#d84a4a", 1, false, "medium", run)).toBe(false);
    const tokens = await tokensForScene(aid, sid, P1, false, run);
    const marker = tokens.find((t) => t.kind === "marker")!;
    expect(marker.canMove).toBe(false);
    expect(await removeMarker(aid, tokens.find((t) => t.kind === "hero")!.id, run)).toBe(false);
    expect(await removeMarker(aid, marker.id, run)).toBe(true);
  });

  it("adds a batch of numbered markers, and carries on numbering from the highest", async () => {
    const { run, aid, sid } = await setup();
    expect(await addMarkers(aid, sid, "Shield trooper", "#d84a4a", 12, true, "medium", run)).toBe(true);
    expect(await addMarkers(aid, sid, "Shield trooper", "#d84a4a", 3, true, "medium", run)).toBe(true);
    expect(await addMarkers(aid, sid, "Probe droid", "#4a90d8", 1, false, "large", run)).toBe(true);
    const markers = (await tokensForScene(aid, sid, GM, true, run)).filter((t) => t.kind === "marker");
    const troopers = markers.filter((t) => t.label === "Shield trooper");
    expect(troopers.map((t) => t.number).sort((a, b) => a! - b!)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(markers.find((t) => t.label === "Probe droid")!.number).toBeNull();
    expect(new Set(troopers.map((t) => `${t.x},${t.y}`)).size).toBe(15);
  });

  it("lets the Games Master set conditions and numbers, and a player turn only their own Hero", async () => {
    const { run, aid, sid } = await setup();
    const [kess, rodd] = await tokensForScene(aid, sid, P1, false, run);
    expect(kess.conditions).toEqual([]);
    expect(kess.facing).toBe(0);

    const stun = await setTokenLook(aid, kess.id, GM, true, { conditions: ["stunned"] }, run);
    expect(stun).toEqual({ ok: true, label: "Kess", conditions: ["stunned"], conditionsChanged: true });
    expect(await setTokenLook(aid, kess.id, GM, true, { conditions: ["stunned"] }, run)).toMatchObject({ conditionsChanged: false });
    expect(await setTokenLook(aid, kess.id, GM, true, { conditions: ["stunned", "weakened"] }, run)).toMatchObject({ conditions: ["stunned", "weakened"], conditionsChanged: true });
    expect(await setTokenLook(aid, kess.id, P1, false, { conditions: [] }, run)).toEqual({ ok: false });
    expect(await setTokenLook(aid, kess.id, P1, false, { numbered: true }, run)).toEqual({ ok: false });

    expect(await setTokenLook(aid, kess.id, P1, false, { facing: 405 }, run)).toMatchObject({ ok: true });
    expect(await setTokenLook(aid, rodd.id, P1, false, { facing: 90 }, run)).toEqual({ ok: false });
    expect(await setTokenLook(aid, rodd.id, GM, true, { facing: -90, numbered: true }, run)).toMatchObject({ ok: true });
    expect(await setTokenLook(aid, "00000000-0000-0000-0000-0000000000ff", GM, true, { facing: 1 }, run)).toEqual({ ok: false });

    const after = await tokensForScene(aid, sid, GM, true, run);
    const k = after.find((t) => t.label === "Kess")!;
    const r = after.find((t) => t.label === "Rodd")!;
    expect([k.conditions, k.facing, k.number]).toEqual([["stunned", "weakened"], 45, null]);
    expect([r.facing, r.number]).toEqual([270, 1]);
    await setTokenLook(aid, r.id, GM, true, { numbered: false }, run);
    expect((await tokensForScene(aid, sid, GM, true, run)).find((t) => t.label === "Rodd")!.number).toBeNull();
  });

  it("gives tokens a size: Heroes medium, markers as chosen, and only the Games Master can change it", async () => {
    const { run, aid, sid } = await setup();
    await addMarkers(aid, sid, "Probe droid", "#4a90d8", 1, false, "large", run);
    const tokens = await tokensForScene(aid, sid, P1, false, run);
    expect(tokens.filter((t) => t.kind === "hero").map((t) => t.size)).toEqual(["medium", "medium"]);
    expect(tokens.find((t) => t.kind === "marker")!.size).toBe("large");
    const kess = tokens.find((t) => t.label === "Kess")!;
    expect(await setTokenLook(aid, kess.id, P1, false, { size: "huge" }, run)).toEqual({ ok: false });
    expect(await setTokenLook(aid, kess.id, GM, true, { size: "huge" }, run)).toMatchObject({ ok: true });
    expect((await tokensForScene(aid, sid, GM, true, run)).find((t) => t.label === "Kess")!.size).toBe("huge");
  });

  it("hides the token of a Hero who is no longer active", async () => {
    const { db, run, aid, sid } = await setup();
    await tokensForScene(aid, sid, GM, true, run);
    await db.query("update v2.adventure_heroes set active = false where hero_id = 'u-2'");
    expect((await tokensForScene(aid, sid, GM, true, run)).map((t) => t.label)).toEqual(["Kess"]);
  });
});
