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

  describe("Heroes in a group", () => {
    async function withHeroes() {
      const { db, run } = await setup();
      const s = groupStore(run);
      const id = await s.create(GM, input);
      const code = (await s.get(id, GM))!.inviteCode;
      for (const [hid, owner, name] of [["u-a", P1, "Kess"], ["u-b", P1, "Dorn"], ["u-c", P2, "Vee"]]) {
        await db.query("insert into v2.heroes (id, owner_id, name, hero, tracker) values ($1, $2, $3, '{}', '{}')", [hid, owner, name]);
      }
      await s.join(code, P1, "u-a");
      await s.join(code, P2, null);
      return { s, id, db };
    }

    it("holds several Heroes per player, active or inactive, and lists active ones first", async () => {
      const { s, id } = await withHeroes();
      expect(await s.setHero(id, P1, "u-b")).toBe(true);
      expect(await s.setHero(id, P2, "u-c")).toBe(true);
      expect(await s.updateHero(id, "u-b", P1, { active: false })).toBe(true);
      const g = await s.get(id, GM);
      expect(g?.heroes.map((h) => [h.name, h.active, h.visibility])).toEqual([["Kess", true, "gm"], ["Vee", true, "gm"], ["Dorn", false, "gm"]]);
    });

    it("lets the owner set visibility and active, the Games Master only active, and nobody else anything", async () => {
      const { s, id } = await withHeroes();
      expect(await s.updateHero(id, "u-a", P1, { visibility: "group" })).toBe(true);
      expect(await s.updateHero(id, "u-a", GM, { visibility: "gm" })).toBe(false);
      expect(await s.updateHero(id, "u-a", GM, { active: false })).toBe(true);
      expect(await s.updateHero(id, "u-a", P2, { active: true })).toBe(false);
      expect(await s.updateHero(id, "u-nope", P1, { active: true })).toBe(false);
      const h = (await s.get(id, P1))!.heroes[0];
      expect([h.active, h.visibility]).toEqual([false, "group"]);
    });

    it("unassigns a Hero for its owner or the Games Master, leaving the player in the group", async () => {
      const { s, id } = await withHeroes();
      expect(await s.unassign(id, "u-a", P2)).toBe(false);
      expect(await s.unassign(id, "u-a", P1)).toBe(true);
      expect(await s.unassign(id, "u-a", P1)).toBe(false);
      await s.setHero(id, P2, "u-c");
      expect(await s.unassign(id, "u-c", GM)).toBe(true);
      const g = await s.get(id, P1);
      expect(g?.heroes).toEqual([]);
      expect(g?.members.map((m) => m.role)).toEqual(["gm", "player", "player"]);
    });

    it("lets the Games Master always read a sheet, other players only when it is visible, and strangers never", async () => {
      const { s, id } = await withHeroes();
      const STRANGER = "00000000-0000-0000-0000-00000000000d";
      expect(await s.readAccess("u-a", GM)).toBe("gm");
      expect(await s.readAccess("u-a", P2)).toBeNull();
      await s.updateHero(id, "u-a", P1, { visibility: "group" });
      expect(await s.readAccess("u-a", P2)).toBe("group");
      expect(await s.readAccess("u-a", STRANGER)).toBeNull();
    });

    it("drops a player's Heroes when they leave or are removed", async () => {
      const { s, id } = await withHeroes();
      await s.setHero(id, P2, "u-c");
      expect(await s.leave(id, P2)).toBe(true);
      expect((await s.get(id, GM))?.heroes.map((h) => h.name)).toEqual(["Kess"]);
      expect(await s.remove(id, GM, P1)).toBe(true);
      expect((await s.get(id, GM))?.heroes).toEqual([]);
    });
  });

  describe("adventures in a group", () => {
    const adv = (title: string, year: number, era: "BBY" | "ABY", active = true) => ({ title, year, era, blurb: "", vttUrl: "", active });
    it("lets any member start one and be its Games Master, and lists current and past in timeline order", async () => {
      const { db, run } = await setup();
      const s = groupStore(run);
      const id = await s.create(GM, input);
      const code = (await s.get(id, GM))!.inviteCode;
      await db.query("insert into v2.heroes (id, owner_id, name, hero, tracker) values ('u-a', $1, 'Kess', '{}', '{}')", [P1]);
      await s.join(code, P1, "u-a");
      expect(await s.createAdventure(id, P2, adv("Nope", 1, "ABY"))).toBe(false);
      await s.createAdventure(id, GM, adv("Later", 7, "ABY"));
      const earlier = (await s.createAdventure(id, GM, adv("Earlier", 140, "BBY"))) as string;
      await s.createAdventure(id, GM, adv("Finished", 13, "BBY", false));
      const mine = (await s.createAdventure(id, P1, adv("Kess runs this", 200, "ABY"))) as string;
      await s.setHero(id, P1, "u-a", earlier);
      const g = await s.get(id, P1);
      expect(g?.adventures.map((a) => [a.title, a.active])).toEqual([["Earlier", true], ["Finished", false], ["Later", true], ["Kess runs this", true]]);
      expect(g?.adventures[0].heroCount).toBe(1);
      expect(g?.adventures[0].viewerRole).toBe("player");
      expect(g?.adventures[3].viewerRole).toBe("gm");
      expect(g?.adventures[3].gmName).toBeTruthy();
      expect((await s.get(id, GM))?.adventures[0].viewerRole).toBe("gm");
      expect(mine).toBeTruthy();
    });

    it("counts a player's adventures, so a player with none is a spectator", async () => {
      const { db, run } = await setup();
      const s = groupStore(run);
      const id = await s.create(GM, input);
      const code = (await s.get(id, GM))!.inviteCode;
      await db.query("insert into v2.heroes (id, owner_id, name, hero, tracker) values ('u-a', $1, 'Kess', '{}', '{}')", [P1]);
      await s.join(code, P1, "u-a");
      await s.join(code, P2, null);
      const one = (await s.createAdventure(id, GM, adv("One", 1, "ABY"))) as string;
      const two = (await s.createAdventure(id, GM, adv("Two", 2, "ABY"))) as string;
      await s.setHero(id, P1, "u-a", one);
      await s.setHero(id, P1, "u-a", two);
      const m = (await s.get(id, GM))!.members;
      expect(m.map((x) => [x.role, x.adventureCount, x.owner])).toEqual([["gm", 2, true], ["player", 2, false], ["player", 0, false]]);
    });

    it("takes a Hero out of the adventures when it leaves the group, and lets only the Games Master disband", async () => {
      const { db, run } = await setup();
      const s = groupStore(run);
      const id = await s.create(GM, input);
      const code = (await s.get(id, GM))!.inviteCode;
      await db.query("insert into v2.heroes (id, owner_id, name, hero, tracker) values ('u-a', $1, 'Kess', '{}', '{}')", [P1]);
      await s.join(code, P1, "u-a");
      const one = (await s.createAdventure(id, GM, adv("One", 1, "ABY"))) as string;
      await s.setHero(id, P1, "u-a", one);
      expect((await s.get(id, GM))?.adventures[0].heroCount).toBe(1);
      await s.leave(id, P1);
      expect((await s.get(id, GM))?.adventures[0].heroCount).toBe(0);
      expect(await s.disband(id, P1)).toBe(false);
      expect(await s.disband(id, GM)).toBe(true);
      expect(await s.get(id, GM)).toBeNull();
      expect((await db.query("select count(*)::int as n from v2.heroes")).rows[0]).toEqual({ n: 1 });
    });

    it("takes a Hero out of one adventure only, and shows the owner among the players", async () => {
      const { db, run } = await setup();
      const s = groupStore(run);
      const id = await s.create(GM, input);
      const code = (await s.get(id, GM))!.inviteCode;
      await db.query("insert into v2.heroes (id, owner_id, name, hero, tracker) values ('u-a', $1, 'Kess', '{}', '{}')", [P1]);
      await s.join(code, P1, "u-a");
      const one = (await s.createAdventure(id, GM, adv("One", 1, "ABY"))) as string;
      const two = (await s.createAdventure(id, GM, adv("Two", 2, "ABY"))) as string;
      await s.setHero(id, P1, "u-a", one);
      await s.setHero(id, P1, "u-a", two);
      expect(await s.removeFromAdventure(id, one, "u-a", P2)).toBe(false);
      expect(await s.removeFromAdventure(id, one, "u-a", GM)).toBe(true);
      const g = await s.get(id, GM);
      expect(g?.adventures.map((a) => [a.title, a.heroCount])).toEqual([["One", 0], ["Two", 1]]);
      expect(g?.heroes.map((h) => h.heroId)).toEqual(["u-a"]);
      expect((await s.listFor(GM))[0].players).toHaveLength(2);
    });

    it("points a Hero at the adventure it is playing in, and says who runs each adventure", async () => {
      const { db, run } = await setup();
      const s = groupStore(run);
      const id = await s.create(GM, input);
      const code = (await s.get(id, GM))!.inviteCode;
      await db.query("insert into v2.heroes (id, owner_id, name, hero, tracker) values ('u-a', $1, 'Kess', '{}', '{}')", [P1]);
      await s.join(code, P1, "u-a");
      expect(await s.poolForHero("u-a")).toBeNull();
      const old = (await s.createAdventure(id, GM, adv("Old", 1, "BBY", false))) as string;
      await s.setHero(id, P1, "u-a", old);
      expect(await s.poolForHero("u-a")).toMatchObject({ adventureId: old, current: false });
      const live = (await s.createAdventure(id, GM, adv("Live", 5, "ABY"))) as string;
      await s.setHero(id, P1, "u-a", live);
      expect(await s.poolForHero("u-a")).toMatchObject({ adventureId: live, title: "Live", current: true });
      expect(await s.adventureAccess(live, GM)).toEqual({ gm: true, active: true });
      expect(await s.adventureAccess(live, P1)).toEqual({ gm: false, active: true });
      expect(await s.adventureAccess(old, GM)).toEqual({ gm: true, active: false });
    });

    it("lists groups by where their adventures sit on the timeline", async () => {
      const { run } = await setup();
      const s = groupStore(run);
      const late = await s.create(GM, { ...input, title: "Late" });
      const early = await s.create(GM, { ...input, title: "Early" });
      await s.createAdventure(late, GM, adv("L", 7, "ABY"));
      await s.createAdventure(early, GM, adv("E", 231, "BBY"));
      expect((await s.listFor(GM)).map((g) => g.title)).toEqual(["Early", "Late"]);
    });
  });
});
