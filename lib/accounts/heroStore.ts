import type { Executor } from "../migrate";
import { withDatabase } from "../pgExecutor";
import type { Hero } from "../hero/types";
import type { Character } from "../types";

/** Ids of account-owned Heroes start with this, so every route can tell them from the old player Heroes */
export const HERO_PREFIX = "u-";
export const isOwnedHeroId = (id: string) => id.startsWith(HERO_PREFIX);

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

/**
 * The Hero storage for one signed-in owner. Every query is scoped to that owner, so another account's
 * Hero reads as "not found". Shaped like the parts of the existing Store the builder and tracker use.
 */
export function ownedHeroStore(owner: string, run: Run = withDatabase) {
  const json = (v: unknown) => JSON.stringify(v);
  return {
    async character(id: string): Promise<Character | null> {
      const rows = await run((x) => x.all("select tracker from v2.heroes where id = $1 and owner_id = $2 and archived_at is null", [id, owner]));
      return (rows[0]?.tracker as Character | undefined) ?? null;
    },
    async update(id: string, patch: Partial<Character>): Promise<Character | null> {
      const rows = await run((x) =>
        x.all(
          `update v2.heroes set tracker = tracker || $3::jsonb, updated_at = now()
           where id = $1 and owner_id = $2 and archived_at is null returning tracker`,
          [id, owner, json(patch)],
        ),
      );
      return (rows[0]?.tracker as Character | undefined) ?? null;
    },
    async hero(id: string): Promise<Hero | null> {
      const rows = await run((x) => x.all("select hero from v2.heroes where id = $1 and owner_id = $2 and archived_at is null", [id, owner]));
      return (rows[0]?.hero as Hero | undefined) ?? null;
    },
    async saveHero(id: string, hero: Hero, characterPatch?: Partial<Character>): Promise<void> {
      const rows = await run((x) =>
        x.all(
          `update v2.heroes set hero = $3::jsonb, tracker = tracker || $4::jsonb, name = $5, updated_at = now()
           where id = $1 and owner_id = $2 and archived_at is null returning id`,
          [id, owner, json(hero), json(characterPatch ?? {}), hero.identity.name.trim() || "Unnamed Hero"],
        ),
      );
      if (!rows.length) throw new Error("Hero not found");
    },
    /** Reads and rewrites a Hero with its row locked, so two saves at once can't overwrite each other */
    async changeHero<T extends { hero: Hero; characterPatch?: Partial<Character> } | { error: string }>(id: string, change: (hero: Hero) => T): Promise<T | null> {
      return run(async (x) => {
        await x.run("begin");
        const rows = await x.all("select hero from v2.heroes where id = $1 and owner_id = $2 and archived_at is null for update", [id, owner]);
        const current = rows[0]?.hero as Hero | undefined;
        const next = current ? change(current) : null;
        if (next && "hero" in next) {
          await x.all(
            "update v2.heroes set hero = $3::jsonb, tracker = tracker || $4::jsonb, name = $5, updated_at = now() where id = $1 and owner_id = $2",
            [id, owner, json(next.hero), json(next.characterPatch ?? {}), next.hero.identity.name.trim() || "Unnamed Hero"],
          );
        }
        await x.run("commit");
        return next;
      });
    },
    async createHero(hero: Hero, character: Character): Promise<void> {
      await run((x) =>
        x.all("insert into v2.heroes (id, owner_id, name, hero, tracker) values ($1, $2, $3, $4::jsonb, $5::jsonb)", [character.id, owner, character.name, json(hero), json(character)]),
      );
    },
    async addHero(): Promise<void> {
      throw new Error("Account Heroes are always created with a build");
    },
    async list(): Promise<Character[]> {
      const rows = await run((x) => x.all("select tracker from v2.heroes where owner_id = $1 and archived_at is null order by lower(name)", [owner]));
      return rows.map((r) => r.tracker as Character);
    },
  };
}

export type OwnedHeroStore = ReturnType<typeof ownedHeroStore>;

/** A Hero for reading, whoever owns it. Callers must already have checked the reader may see it (see groupStore.readAccess). */
export async function readableHero(id: string, run: Run = withDatabase): Promise<{ character: Character; hero: Hero; ownerName: string } | null> {
  const rows = await run((x) =>
    x.all(
      `select h.tracker, h.hero, p.username from v2.heroes h left join v2.profiles p on p.user_id = h.owner_id
       where h.id = $1 and h.archived_at is null`,
      [id],
    ),
  );
  const r = rows[0];
  return r ? { character: r.tracker as Character, hero: r.hero as Hero, ownerName: (r.username as string | null) ?? "A player" } : null;
}
