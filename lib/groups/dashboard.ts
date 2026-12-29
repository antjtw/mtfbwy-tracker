import { readableHero, ownedHeroStore } from "@/lib/accounts/heroStore";
import type { Executor } from "@/lib/migrate";
import { groupStore } from "@/lib/groups/store";
import { withDatabase } from "@/lib/pgExecutor";
import { listConditions } from "@/lib/vtt/conditions";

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
export async function logAdventure(adventureId: string, actor: string | null, kind: string, data: Record<string, unknown>, run: Run = withDatabase): Promise<void> {
  await run((x) => x.all("insert into v2.adventure_log (adventure_id, actor, kind, data) values ($1::uuid, $2::uuid, $3, $4::jsonb)", [adventureId, actor, kind, JSON.stringify(data)])).catch(() => undefined);
}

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
  await logAdventure(adventureId, gm, "vitals", { heroId, name: c.name, field, from: before, to: next, by: "gm" }, run);
  return next;
}

// ---------------------------------------------------------------- the roll feed

const FIELD_LABEL: Record<string, string> = { hp_used: "Hit point", wp_used: "Willpower", ar_used: "Armour" };

export interface FeedEntry {
  id: number;
  at: string;
  kind: string;
  text: string;
}

/** True when the user belongs to the group the adventure is in */
export async function isAdventureMember(adventureId: string, user: string, run: Run = withDatabase): Promise<boolean> {
  const rows = await run((x) =>
    x.all("select 1 as ok from v2.adventures a join v2.group_members m on m.group_id = a.group_id where a.id = $1::uuid and m.user_id = $2::uuid", [adventureId, user]),
  );
  return rows.length > 0;
}

function describe(kind: string, d: Record<string, unknown>): string | null {
  if (kind === "roll") return `${d.name ?? "A Hero"}: ${d.text ?? ""}`;
  if (kind === "vitals") return `${d.name ?? "A Hero"}: ${FIELD_LABEL[d.field as string] ?? "Slots"} slots used ${d.from} to ${d.to}${d.by === "gm" ? " (Games Master)" : ""}`;
  if (kind === "condition") {
    const list = Array.isArray(d.conditions) ? listConditions(d.conditions as string[]) : "";
    return list ? `${d.name} is now ${list}` : `${d.name} is no longer affected`;
  }
  if (kind === "nav") return typeof d.text === "string" ? d.text : null;
  if (kind === "scene") return d.name ? `Games Master opened the scene: ${d.name}` : "Games Master cleared the scene";
  if (kind === "despair") return d.source === "start" ? `Despair starts at ${d.value}` : `Games Master set Despair to ${d.value}`;
  return null;
}

/** The feed for an adventure: the latest entries, oldest first. With `after`, only what came since that id. */
export async function feedSince(adventureId: string, after: number | null, limit = 50, run: Run = withDatabase): Promise<FeedEntry[]> {
  const rows = await run((x) =>
    after === null
      ? x.all("select id, at, kind, data from v2.adventure_log where adventure_id = $1::uuid order by id desc limit $2", [adventureId, limit])
      : x.all("select id, at, kind, data from v2.adventure_log where adventure_id = $1::uuid and id > $3 order by id desc limit $2", [adventureId, limit, after]),
  );
  return rows
    .map((r) => ({ id: Number(r.id), at: new Date(r.at as string).toISOString(), kind: r.kind as string, text: describe(r.kind as string, r.data as Record<string, unknown>) }))
    .filter((e): e is FeedEntry => e.text !== null)
    .reverse();
}

/** Writes a Hero's event to the feed of the adventure it is playing in now. Does nothing when it isn't in a current adventure. */
export async function logForHero(heroId: string, actor: string | null, kind: string, data: Record<string, unknown>): Promise<void> {
  const pool = await groupStore().poolForHero(heroId).catch(() => null);
  if (!pool?.current) return;
  await logAdventure(pool.adventureId, actor, kind, data);
}
