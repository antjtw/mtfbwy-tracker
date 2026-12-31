import { withDatabase } from "../pgExecutor";
import { readableHero } from "../accounts/heroStore";
import { buildSheet } from "../hero/sheet";
import { ruleConditions } from "../rules/conditions";
import { getStore } from "../store";

/** One Hero's vitals as the Games Master's dashboard shows them */
export interface DashHero {
  id: string;
  name: string;
  player: string;
  portrait: string | null;
  hp: { max: number; used: number };
  ar: { max: number; used: number };
  wp: { max: number; used: number };
  evasion: number;
  conditions: string[];
}

/** True when this user is the adventure's Games Master. The only gate on the dashboard. */
export async function isAdventureGm(adventureId: string, user: string): Promise<boolean> {
  const rows = await withDatabase((x) => x.all("select 1 as ok from v2.adventures where id = $1::uuid and gm_id = $2::uuid", [adventureId, user])).catch(() => []);
  return rows.length > 0;
}

/** Every active Hero in the adventure, A to Z by name */
export async function dashboardHeroes(adventureId: string): Promise<DashHero[]> {
  const ids = (await withDatabase((x) => x.all("select ah.hero_id as id from v2.adventure_heroes ah where ah.adventure_id = $1::uuid and ah.active", [adventureId]))) as unknown as { id: string }[];
  const cards = await getStore().cards();
  const names = new Map(ruleConditions().map((c) => [c.id, c.name]));
  const heroes = await Promise.all(
    ids.map(async ({ id }): Promise<DashHero | null> => {
      const r = await readableHero(id).catch(() => null);
      if (!r) return null;
      const c = r.character;
      const sheet = buildSheet(r.hero, cards);
      const portrait = typeof sheet.portrait === "string" ? sheet.portrait : null;
      return {
        id,
        name: c.name,
        player: r.ownerName,
        portrait,
        hp: { max: c.hp_max, used: c.hp_used },
        ar: { max: c.ar_max, used: c.ar_used },
        wp: { max: c.wp_max, used: c.wp_used },
        evasion: sheet.evasion,
        conditions: (sheet.conditions ?? []).map((k) => names.get(k) ?? k),
      };
    }),
  );
  return heroes.filter((h): h is DashHero => h !== null).sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}
