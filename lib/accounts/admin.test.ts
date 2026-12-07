import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { applyMigrations, listMigrations, type Executor } from "../migrate";
import { getUser, listUsers, packOverrides, setPackOverrides, updateProfile } from "./admin";
import { PACKS } from "../hero/packs";

const executor = (db: PGlite): Executor => ({
  run: async (sql) => {
    await db.exec(sql);
  },
  all: async (sql, params) => (await db.query(sql, params)).rows as Record<string, unknown>[],
});

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const C = "00000000-0000-0000-0000-00000000000c";

async function setup() {
  const db = new PGlite();
  // What Supabase has: an auth schema with users, and the old public tables
  await db.exec("create schema auth; create table auth.users (id uuid primary key, email text, created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz);");
  await db.exec("create table players (id text primary key, name text); create table characters (id text primary key, player_id text references players(id) on delete cascade, name text); create table despair (adventure text primary key, value int not null default 0 check (value between 0 and 12), updated_at timestamptz not null default now());");
  await applyMigrations(executor(db), await listMigrations());
  await db.exec(`insert into auth.users (id, email) values ('${A}', 'ant@example.com'), ('${B}', 'bee@example.com'), ('${C}', 'cee@example.com')`);
  await db.exec(`insert into v2.profiles (user_id, username, username_lower) values ('${A}', 'Ant_W', 'ant_w'), ('${B}', 'Bee', 'bee')`);
  const run = <T,>(fn: (x: Executor) => Promise<T>) => fn(executor(db));
  return { db, run };
}

describe("admin user queries", () => {
  it("lists everyone, including accounts with no profile, and searches by username or email", async () => {
    const { run } = await setup();
    const all = await listUsers("", 50, 0, run);
    expect(all.total).toBe(3);
    expect(all.users.find((u) => u.email === "cee@example.com")?.username).toBeNull();
    expect((await listUsers("ant_", 50, 0, run)).users.map((u) => u.email)).toEqual(["ant@example.com"]);
    expect((await listUsers("BEE@", 50, 0, run)).total).toBe(1);
    expect((await listUsers("100%", 50, 0, run)).total).toBe(0); // % is searched for literally
    expect((await listUsers("", 1, 2, run)).users).toHaveLength(1);
  });

  it("reads one user, and nothing for a bad id", async () => {
    const { run } = await setup();
    expect((await getUser(A, run))?.email).toBe("ant@example.com");
    expect(await getUser("not-an-id", run)).toBeNull();
    expect(await getUser("00000000-0000-0000-0000-0000000000ff", run)).toBeNull();
  });

  it("changes status, admin flag and username, and refuses a taken username", async () => {
    const { run } = await setup();
    expect(await updateProfile(B, { status: "suspended", is_admin: true }, run)).toBe("ok");
    expect(await getUser(B, run)).toMatchObject({ status: "suspended", is_admin: true, username: "Bee" });
    expect(await updateProfile(B, { username: "ANT_W" }, run)).toBe("username_taken");
    expect(await updateProfile(B, { username: "Beatrice" }, run)).toBe("ok");
    expect((await getUser(B, run))?.username).toBe("Beatrice");
  });

  it("makes a profile for an account that never had one, and refuses a user that doesn't exist", async () => {
    const { run } = await setup();
    expect(await updateProfile(C, { is_admin: true }, run)).toBe("ok");
    expect(await getUser(C, run)).toMatchObject({ is_admin: true, status: "active" });
    expect(await updateProfile("00000000-0000-0000-0000-0000000000ff", { is_admin: true }, run)).toBe("no_user");
  });

  it("stores pack choices per account, replacing the old ones and ignoring unknown packs", async () => {
    const { run } = await setup();
    const [, droids, , myths] = PACKS.slice(0, 5);
    await setPackOverrides(A, { [droids.id]: true, [myths.id]: false, nonsense: true }, run);
    expect(await packOverrides(A, run)).toEqual({ [droids.id]: true, [myths.id]: false });
    await setPackOverrides(A, { [myths.id]: true }, run);
    expect(await packOverrides(A, run)).toEqual({ [myths.id]: true });
    expect(await packOverrides(B, run)).toEqual({});
  });
});
