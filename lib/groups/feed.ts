import type { Executor } from "../migrate";
import { withDatabase } from "../pgExecutor";
import { groupStore } from "./store";
import type { FeedEvent } from "../feedEvent";
import { parts, wordsFor, type CritKind, type Fact, type Person } from "../feedWords";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

/** Writes one line in an adventure's record. Never throws: a failed log must not fail a roll. */
export async function logAdventure(adventureId: string, actor: string | null, kind: string, data: Record<string, unknown>, run: Run = withDatabase): Promise<void> {
  await run((x) => x.all("insert into v2.adventure_log (adventure_id, actor, kind, data) values ($1::uuid, $2::uuid, $3, $4::jsonb)", [adventureId, actor, kind, JSON.stringify(data)])).catch(() => undefined);
}

/** True when the user belongs to the group the adventure is in */
export async function isAdventureMember(adventureId: string, user: string, run: Run = withDatabase): Promise<boolean> {
  const rows = await run((x) =>
    x.all("select 1 as ok from v2.adventures a join v2.group_members m on m.group_id = a.group_id where a.id = $1::uuid and m.user_id = $2::uuid", [adventureId, user]),
  );
  return rows.length > 0;
}

// ---------------------------------------------------------------- what a Hero's browser may send

const int = (v: unknown, lo: number, hi: number): number | undefined => (typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : undefined);
const str = (v: unknown, max = 60): string | undefined => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ").slice(0, max) : undefined);
const oneOf = <T extends string>(v: unknown, ok: readonly T[]): T | undefined => (ok.includes(v as T) ? (v as T) : undefined);

/**
 * Checks a roll's facts from the browser and keeps only what is allowed, with the Hero named by the server. Null when it is not a roll.
 * The player's browser sends numbers and short labels; the server writes the words.
 */
export function cleanRollFact(raw: unknown, hero: Person): Fact | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const what = str(f.what, 40);
  const crit = oneOf<CritKind>(f.crit, ["minor", "major", "failure"]);
  const tone = oneOf(f.tone, ["balance", "despair"] as const);
  switch (f.kind) {
    case "roll_landed":
    case "roll_disregarded":
    case "roll_settled": {
      const total = int(f.total, -99, 999);
      const die = int(f.die, 1, 12);
      if (!what || (crit ? die === undefined : !tone || total === undefined)) return null;
      const base = { hero, what, tone, total, crit, die, defiant: f.defiant === true ? true : undefined };
      if (f.kind !== "roll_settled") return { kind: f.kind, ...base } as Fact;
      const c = (f.change ?? {}) as Record<string, unknown>;
      const wpRaw = c.willpower;
      const willpower = wpRaw === "all" ? ("all" as const) : int(wpRaw, -12, 12);
      return { kind: "roll_settled", ...base, success: f.success === true, change: { willpower: willpower || undefined, despair: int(c.despair, 0, 12), freeMove: c.freeMove === true ? true : undefined, focusToGM: c.focusToGM === true ? true : undefined } };
    }
    case "crit_outcome": {
      const roll = int(f.roll, 1, 20);
      return roll ? { kind: "crit_outcome", hero, roll } : null;
    }
    case "damage": {
      const amount = int(f.amount, 0, 999);
      const weapon = str(f.weapon, 60);
      return amount === undefined || !weapon ? null : { kind: "damage", hero, amount, weapon, crit: oneOf(f.crit, ["minor", "major"] as const) };
    }
    case "path_die": {
      const amount = int(f.amount, 0, 99);
      const name = str(f.name, 30);
      return amount === undefined || !name ? null : { kind: "path_die", hero, name, amount, willpower: int(f.willpower, 1, 12) };
    }
    case "other_dice": {
      const total = int(f.total, 0, 9999);
      const dice = str(f.dice, 40);
      return total === undefined || !dice ? null : { kind: "other_dice", hero, dice, total };
    }
  }
  return null;
}

/**
 * Writes one step of a roll to the feed of the adventure the Hero is playing in now. Each step has the roll's key; a step already logged
 * for that key is ignored, and an old entry is never edited, so `after` never misses a change. Returns false when nothing was written.
 */
export async function logRollStep(heroId: string, owner: string, heroName: string, avatar: string | null, key: string, step: number, fact: Fact, run: Run = withDatabase): Promise<boolean> {
  const pool = await groupStore().poolForHero(heroId).catch(() => null);
  if (!pool?.current) return false;
  const dup = await run((x) =>
    x.all("select 1 as ok from v2.adventure_log where adventure_id = $1::uuid and actor = $2::uuid and data->>'key' = $3 and (data->>'step')::int = $4 limit 1", [pool.adventureId, owner, key, step]),
  ).catch(() => []);
  if (dup.length) return false;
  const { hero: _h, ...facts } = fact as Fact & { hero?: Person };
  void _h;
  await logAdventure(pool.adventureId, owner, "roll", { key, step, fact: facts, hero: { id: heroId, name: heroName, owner }, avatar });
  return true;
}

// ---------------------------------------------------------------- reading the feed

interface Row {
  id: number | string;
  at: string | Date;
  kind: string;
  data: Record<string, unknown>;
}

/** One row, worded for this viewer. Entries from before facts were kept are plain lines, for the roll feed only. */
export function present(r: Row, viewer: string, names: boolean): FeedEvent | null {
  const d = r.data ?? {};
  const base = { id: Number(r.id), at: new Date(r.at).toISOString(), kind: r.kind };
  if (r.kind === "roll" && d.fact && typeof d.key === "string") {
    const h = d.hero as { name?: string; owner?: string } | undefined;
    const fact = { ...(d.fact as object), hero: { name: h?.name ?? "A Hero", owner: h?.owner ?? null } } as Fact;
    const w = wordsFor(fact, viewer, { names });
    return { ...base, key: d.key, step: Number(d.step) || 1, title: w.title, body: w.body, avatar: typeof d.avatar === "string" ? d.avatar : null, notify: true };
  }
  const text = typeof d.text === "string" ? (r.kind === "roll" ? `${d.name ?? "A Hero"}: ${d.text}` : d.text) : null;
  if (!text) return null;
  return { ...base, key: `log-${r.id}`, step: 1, title: text, body: parts(""), avatar: null, notify: false };
}

/** True when one person has more than one Hero in the adventure: names are used for both */
async function hasTwoHeroes(adventureId: string, viewer: string, run: Run): Promise<boolean> {
  const rows = await run((x) =>
    x.all("select count(*)::int as n from v2.adventure_heroes ah join v2.heroes h on h.id = ah.hero_id where ah.adventure_id = $1::uuid and ah.active and h.owner_id = $2::uuid", [adventureId, viewer]),
  ).catch(() => []);
  return Number(rows[0]?.n ?? 0) > 1;
}

export async function latestId(adventureId: string, run: Run = withDatabase): Promise<number> {
  const rows = await run((x) => x.all("select coalesce(max(id), 0)::bigint as id from v2.adventure_log where adventure_id = $1::uuid", [adventureId])).catch(() => []);
  return Number(rows[0]?.id ?? 0);
}

/** Everything newer than `after`, oldest first. Every step is sent: the browser keeps the newest step of each key. */
export async function feedAfter(adventureId: string, viewer: string, after: number, limit = 100, run: Run = withDatabase): Promise<FeedEvent[]> {
  const rows = await run((x) =>
    x.all("select id, at, kind, data from v2.adventure_log where adventure_id = $1::uuid and id > $2 order by id asc limit $3", [adventureId, after, limit]),
  );
  const names = await hasTwoHeroes(adventureId, viewer, run);
  return (rows as unknown as Row[]).map((r) => present(r, viewer, names)).filter((e): e is FeedEvent => e !== null);
}

/** Looking back: newest first, one entry for each roll (its newest step). For a history; nothing shows it yet. */
export async function feedBefore(adventureId: string, viewer: string, before: number, limit = 50, run: Run = withDatabase): Promise<FeedEvent[]> {
  const n = Math.max(1, Math.min(100, limit));
  const rows = await run((x) =>
    x.all(
      `select id, at, kind, data from (
         select distinct on (coalesce(data->>'key', 'log-' || id)) id, at, kind, data
         from v2.adventure_log where adventure_id = $1::uuid and id < $2
         order by coalesce(data->>'key', 'log-' || id), id desc
       ) t order by id desc limit $3`,
      [adventureId, before, n],
    ),
  );
  const names = await hasTwoHeroes(adventureId, viewer, run);
  return (rows as unknown as Row[]).map((r) => present(r, viewer, names)).filter((e): e is FeedEvent => e !== null);
}
