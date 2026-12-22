import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import type { Hero } from "../hero/types";
import type { Character } from "../types";
import { applyMigrations, listMigrations, type Executor } from "../migrate";
import { ownedHeroStore } from "./heroStore";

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

const hero = (name: string) => ({ identity: { name }, rulesVersion: "1.2.0" }) as unknown as Hero;
const character = (id: string, name: string) => ({ id, name, description: "Human · Sentinel", hp_max: 7, hp_used: 0, wp_max: 7, wp_used: 0, ar_max: 0, ar_used: 0, adventures: [], tracked: true }) as unknown as Character;
const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";

describe("owner-scoped Hero store", () => {
  it("saves, lists and reads back a Hero for its owner", async () => {
    const { run } = await setup();
    const mine = ownedHeroStore(A, run);
    await mine.createHero(hero("Zed"), character("u-1", "Zed"));
    await mine.createHero(hero("Abby"), character("u-2", "Abby"));
    expect((await mine.list()).map((c) => c.name)).toEqual(["Abby", "Zed"]);
    expect((await mine.character("u-1"))?.name).toBe("Zed");
    expect((await mine.hero("u-1"))?.identity.name).toBe("Zed");
  });

  it("never shows, changes or saves another account's Hero", async () => {
    const { run } = await setup();
    await ownedHeroStore(A, run).createHero(hero("Zed"), character("u-1", "Zed"));
    const other = ownedHeroStore(B, run);
    expect(await other.character("u-1")).toBeNull();
    expect(await other.hero("u-1")).toBeNull();
    expect(await other.update("u-1", { hp_used: 3 })).toBeNull();
    await expect(other.saveHero("u-1", hero("Stolen"))).rejects.toThrow();
    expect(await other.list()).toEqual([]);
    expect((await ownedHeroStore(A, run).character("u-1"))?.hp_used).toBe(0); // untouched
  });

  it("changes a Hero from what is stored now, for its owner only", async () => {
    const { run } = await setup();
    const mine = ownedHeroStore(A, run);
    await mine.createHero(hero("Zed"), character("u-1", "Zed"));
    await mine.changeHero("u-1", (h) => ({ hero: { ...h, play: { used: { "cd:a": 1 } } } }));
    await mine.changeHero("u-1", (h) => ({ hero: { ...h, play: { used: { ...h.play?.used, "cd:b": 2 } } } }));
    expect((await mine.hero("u-1"))?.play?.used).toEqual({ "cd:a": 1, "cd:b": 2 });
    expect(await mine.changeHero("u-1", () => ({ error: "invalid" }))).toEqual({ error: "invalid" });
    expect(await ownedHeroStore(B, run).changeHero("u-1", (h) => ({ hero: h }))).toBeNull();
  });

  it("updates slot usage and saves an edited Hero with its name", async () => {
    const { run } = await setup();
    const mine = ownedHeroStore(A, run);
    await mine.createHero(hero("Zed"), character("u-1", "Zed"));
    expect((await mine.update("u-1", { hp_used: 2 }))?.hp_used).toBe(2);
    await mine.saveHero("u-1", hero("Zedd"), { description: "Twi'lek · Guardian" });
    const c = await mine.character("u-1");
    expect(c).toMatchObject({ name: "Zed", description: "Twi'lek · Guardian", hp_used: 2 }); // slot usage survives an edit
    expect((await mine.list())[0].description).toBe("Twi'lek · Guardian");
  });
});
