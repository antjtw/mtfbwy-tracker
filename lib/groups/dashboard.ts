import { readableHero, ownedHeroStore } from "@/lib/accounts/heroStore";
import type { Executor } from "@/lib/migrate";
import { groupStore } from "@/lib/groups/store";
import { withDatabase } from "@/lib/pgExecutor";
import { logAdventure, logVitals, portraitOf } from "@/lib/groups/feed";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

export const VITAL_FIELDS = ["hp_used", "wp_used", "ar_used"] as const;
export type VitalField = (typeof VITAL_FIELDS)[number];
const MAX_OF: Record<VitalField, "hp_max" | "wp_max" | "ar_max"> = { hp_used: "hp_max", wp_used: "wp_max", ar_used: "ar_max" };

export interface Vitals {
  heroId: string;
  name: string;
  ownerId: string;
  hp: { used: number; max: number };
  wp: { used: number; max: number };
  ar: { used: number; max: number };
}

export interface DespairEntry {
  at: string;
  /** roll: a Hero's roll added Despair; gm: the Games Master set it; start: the starting value */
  source: "roll" | "gm" | "start";
  /** Hero name for rolls */
  who: string;
  delta: number;
  value: number | null;
}

/** Writes one line in an adventure's record */
export { logAdventure };

/** Every change to an adventure's Despair, newest first: rolls that added to it and the Games Master's own changes */
export async function despairHistory(adventureId: string, limit = 50, run: Run = withDatabase): Promise<DespairEntry[]> {
  const rolls = await run((x) =>
    x.all(
      `select r.at, r.despair_delta as delta, coalesce(h.name, 'A Hero') as who
       from public.roll_events r left join v2.heroes h on h.id = r.character_id
       where r.adventure = $1 and r.despair_delta <> 0 order by r.at desc limit $2`,
      [adventureId, limit],
    ),
  ).catch(() => []);
  const logs = await run((x) => x.all("select at, data from v2.adventure_log where adventure_id = $1::uuid and kind = 'despair' order by at desc limit $2", [adventureId, limit])).catch(() => []);
  const out: DespairEntry[] = [
    ...rolls.map((r) => ({ at: new Date(r.at as string).toISOString(), source: "roll" as const, who: r.who as string, delta: Number(r.delta), value: null })),
    ...logs.map((r) => {
      const d = r.data as { delta?: number; value?: number; source?: string };
      return { at: new Date(r.at as string).toISOString(), source: d.source === "start" ? ("start" as const) : ("gm" as const), who: "", delta: Number(d.delta ?? 0), value: typeof d.value === "number" ? d.value : null };
    }),
  ];
  return out.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, limit);
}

/** Current vitals for the given Heroes (the Games Master's snapshot). Heroes that cannot be read are left out. */
export async function vitalsFor(heroes: { heroId: string; name: string; ownerId: string }[]): Promise<Vitals[]> {
  const out: Vitals[] = [];
  for (const h of heroes) {
    const r = await readableHero(h.heroId).catch(() => null);
    if (!r) continue;
    const c = r.character;
    out.push({ heroId: h.heroId, name: h.name, ownerId: h.ownerId, hp: { used: c.hp_used, max: c.hp_max }, wp: { used: c.wp_used, max: c.wp_max }, ar: { used: c.ar_used, max: c.ar_max } });
  }
  return out;
}

/** The Games Master marks slots on a Hero in their adventure: another player's absent, or something went unaccounted for. Returns the saved value, or null when the Hero isn't in the adventure. */
export async function setVital(adventureId: string, gm: string, heroId: string, field: VitalField, value: number, run: Run = withDatabase): Promise<number | null> {
  const row = await run((x) =>
    x.all("select h.owner_id from v2.adventure_heroes ah join v2.heroes h on h.id = ah.hero_id where ah.adventure_id = $1::uuid and ah.hero_id = $2", [adventureId, heroId]),
  );
  if (!row[0]) return null;
  const owner = row[0].owner_id as string;
  const store = ownedHeroStore(owner);
  const c = await store.character(heroId);
  if (!c) return null;
  const max = c[MAX_OF[field]];
  const next = Math.max(0, Math.min(max, value));
  const before = c[field];
  await store.update(heroId, { [field]: next });
  // Hit Points and Willpower go to the feed worded for everyone: the Hero's player is told ("You marked 2 Hit Point slots"), the GM who did it is not.
  // Armour never becomes a notification, so it stays a plain line in the roll feed.
  if (field === "ar_used") await logAdventure(adventureId, gm, "note", { text: `${c.name}: Armour slots used ${before} to ${next} (Games Master)` }, run);
  else {
    const hero = await store.hero(heroId).catch(() => null);
    await logVitals({ heroId, owner, by: gm, adventureId, name: c.name, avatar: portraitOf(hero?.identity?.portrait) }, before, next, max, field, undefined, run);
  }
  return next;
}
