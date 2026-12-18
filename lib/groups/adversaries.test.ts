import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { groupStore } from "./store";
import { applyMigrations, listMigrations, type Executor } from "../migrate";
import { deleteAdversary, inScene, listAdversaries, placeAdversary, placedTypes, saveAdversary, setHpMarked } from "./adversaries";
import { tokensForScene } from "./tokens";

const executor = (db: PGlite): Executor => ({
  run: async (sql) => {
    await db.exec(sql);
  },
  all: async (sql, params) => (await db.query(sql, params)).rows as Record<string, unknown>[],
});
const GM = "00000000-0000-0000-0000-00000000000a";

async function setup() {
  const db = new PGlite();
  await db.exec("create table players (id text primary key, name text); create table characters (id text primary key, player_id text references players(id) on delete cascade, name text); create table despair (adventure text primary key, value int not null default 0 check (value between 0 and 12), updated_at timestamptz not null default now());");
  await applyMigrations(executor(db), await listMigrations());
  const run = <T,>(fn: (x: Executor) => Promise<T>) => fn(executor(db));
  const gs = groupStore(run);
  const gid = await gs.create(GM, { title: "G", year: 19, era: "BBY", blurb: "", vttUrl: "" });
  const aid = (await gs.createAdventure(gid, GM, { title: "A", year: 19, era: "BBY", blurb: "", vttUrl: "", active: true })) as string;
  const bid = (await gs.createAdventure(gid, GM, { title: "B", year: 19, era: "BBY", blurb: "", vttUrl: "", active: true })) as string;
  const sid = ((await db.query("insert into v2.scenes (adventure_id, name) values ($1, 'Hangar') returning id", [aid])).rows[0] as { id: string }).id;
  return { run, aid, bid, sid };
}

describe("adversaries", () => {
  it("saves, lists searchably by name, updates and keeps adventures apart", async () => {
    const { run, aid, bid } = await setup();
    const a = (await saveAdversary(aid, null, "adversary", "Stormtrooper", { type: "minion", tier: 1 }, run))!;
    await saveAdversary(aid, null, "environment", "Collapsing roof", { features: [{ name: "Fall", category: "Trigger move", text: "Rubble." }] }, run);
    expect((await listAdversaries(aid, undefined, run)).map((x) => x.name)).toEqual(["Collapsing roof", "Stormtrooper"]);
    expect((await listAdversaries(aid, "adversary", run)).map((x) => x.name)).toEqual(["Stormtrooper"]);
    expect(a.sheet).toMatchObject({ difficulty: 16, major: 5, hp: 1 });
    expect((await saveAdversary(aid, a.id, "adversary", "Trooper", { type: "standard", tier: 1 }, run))?.sheet.hp).toBe(6);
    expect(await saveAdversary(bid, a.id, "adversary", "Hijack", {}, run)).toBeNull();
    expect(await listAdversaries(bid, undefined, run)).toEqual([]);
  });

  it("places numbered tokens, marks HP within limits, and removes tokens with the adversary", async () => {
    const { run, aid, sid } = await setup();
    const a = (await saveAdversary(aid, null, "adversary", "Trooper", { type: "standard", tier: 0 }, run))!;
    const env = (await saveAdversary(aid, null, "environment", "Smoke", {}, run))!;
    expect(await placeAdversary(aid, sid, a.id, 3, true, run)).toBe(true);
    expect(await placeAdversary(aid, sid, env.id, 1, false, run)).toBe(true);
    const items = await inScene(aid, sid, run);
    expect(items.filter((i) => i.kind === "adversary").map((i) => i.number)).toEqual([1, 2, 3]);
    expect(placedTypes(items)).toEqual([{ type: "standard", count: 3 }]);
    expect(await setHpMarked(aid, items[1].tokenId, 99, run)).toBe(5);
    expect(await setHpMarked(aid, items[1].tokenId, -4, run)).toBe(0);
    const smoke = items.find((i) => i.kind === "environment")!;
    expect(await setHpMarked(aid, smoke.tokenId, 1, run)).toBeNull();
    expect(await tokensForScene(aid, sid, GM, true, run)).toHaveLength(4);
    expect(await deleteAdversary(aid, a.id, run)).toBe(true);
    expect(await tokensForScene(aid, sid, GM, true, run)).toHaveLength(1);
  });
});
