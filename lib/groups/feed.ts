import { randomUUID } from "node:crypto";
import type { Executor } from "../migrate";
import { withDatabase } from "../pgExecutor";
import { groupStore } from "./store";
import type { FeedEvent } from "../feedEvent";
import { parts, wordsFor, type CritKind, type Fact, type Person } from "../feedWords";
import { listConditions } from "../vtt/conditions";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

/** Writes one line in an adventure's record. Never throws: a failed log must not fail a roll. */
export async function logAdventure(adventureId: string, actor: string | null, kind: string, data: Record<string, unknown>, run: Run = withDatabase): Promise<void> {
  await run((x) => x.all("insert into v2.adventure_log (adventure_id, actor, kind, data) values ($1::uuid, $2::uuid, $3, $4::jsonb)", [adventureId, actor, kind, JSON.stringify(data)])).catch(() => undefined);
}

/**
 * True when the user is in this adventure: its Games Master, or the owner of a Hero that is active in it. Being in the same group is not
 * enough, and neither is owning a group or having a Hero only in another of its adventures. This is the only gate on reading a feed.
 */
export async function isAdventureMember(adventureId: string, user: string, run: Run = withDatabase): Promise<boolean> {
  const rows = await run((x) =>
    x.all(
      `select 1 as ok from v2.adventures a
       where a.id = $1::uuid
         and (a.gm_id = $2::uuid
              or exists (select 1 from v2.adventure_heroes ah join v2.heroes h on h.id = ah.hero_id
                         where ah.adventure_id = a.id and ah.active and h.owner_id = $2::uuid))`,
      [adventureId, user],
    ),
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
      return amount === undefined || !weapon ? null : { kind: "damage", hero, amount, weapon, crit: oneOf(f.crit, ["minor", "major"] as const), willpower: int(f.willpower, 1, 12) };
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

// ---------------------------------------------------------------- what the server sees change

/** Who an event is about, for the log: kept as they were at the time so an old entry still reads correctly */
export interface HeroWho {
  heroId: string;
  /** Whose Hero it is. "You" in the words comes from this, whoever made the change. */
  owner: string;
  /** Who made the change, when it is not the owner (the GM editing slots). They are not told about it; the owner and everyone else are. */
  by?: string;
  /** The adventure to write to, when the caller already knows it (the GM's tools). Otherwise the one the Hero is playing in now. */
  adventureId?: string;
  name: string;
  avatar: string | null;
}

export const portraitOf = (portrait: unknown): string | null => (typeof portrait === "string" && /^\/portraits\/[a-z0-9-]+\.(png|jpe?g|webp)$/.test(portrait) ? portrait : null);

type WithoutHero<T> = T extends { hero: Person } ? Omit<T, "hero"> : never;

/** A Hero's change (Fury, a condition, a feature) for the adventure it is playing in now. Does nothing when it is in none. */
export async function logHeroEvent(who: HeroWho, fact: WithoutHero<Fact>, run: Run = withDatabase): Promise<void> {
  const pool = await groupStore().poolForHero(who.heroId).catch(() => null);
  if (!pool?.current) return;
  await logAdventure(pool.adventureId, who.by ?? who.owner, "event", { key: `ev-${randomUUID()}`, step: 1, ...(who.by ? { by: who.by } : {}), fact, hero: { id: who.heroId, name: who.name, owner: who.owner }, avatar: who.avatar }, run);
}

/** A Hit Point or Willpower change ticked by hand. Written as it happens; the feed joins a run of ticks into one event when it is read. */
export async function logVitals(who: HeroWho, from: number, to: number, max: number, field: "hp_used" | "wp_used" = "hp_used", level?: string, run: Run = withDatabase): Promise<void> {
  if (from === to) return;
  const pool = who.adventureId ? { adventureId: who.adventureId, current: true } : await groupStore().poolForHero(who.heroId).catch(() => null);
  if (!pool?.current) return;
  await logAdventure(pool.adventureId, who.by ?? who.owner, "vitals", { ...(who.by ? { by: who.by } : {}), hero: { id: who.heroId, name: who.name, owner: who.owner }, avatar: who.avatar, field, from, to, max, ...(level ? { level } : {}) }, run);
}

const RUN_GAP_MS = 1500;

/**
 * Joins Hit Point ticks into one event: a run goes on while each tick is within 1.5 seconds of the one before. Three quick ticks are
 * one "marked 3 Hit Point slots", and a tick put back is nothing. With `hold`, a run that may still go on (its last tick under 1.5
 * seconds old) stops the list there, so nothing after it is sent yet and the browser's place in the feed stays before it.
 */
export function joinVitals(rows: Row[], now: number, hold: boolean): Row[] {
  const t = (r: Row) => new Date(r.at).getTime();
  const hero = (r: Row) => (r.kind === "vitals" ? `${(r.data?.hero as { id?: string } | undefined)?.id}:${r.data?.field ?? "hp_used"}` : undefined);
  const out: Row[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const id = hero(r);
    if (!id || id.startsWith("undefined")) {
      out.push(r);
      continue;
    }
    const next = rows.slice(i + 1).find((x) => hero(x) === id);
    if (next && t(next) - t(r) < RUN_GAP_MS) continue; // the run goes on
    let start = r;
    for (let j = i - 1; j >= 0; j--) {
      if (hero(rows[j]) !== id) continue;
      if (t(start) - t(rows[j]) < RUN_GAP_MS) start = rows[j];
      else break;
    }
    if (hold && !next && now - t(r) < RUN_GAP_MS) break;
    out.push({ ...r, kind: "vitals-run", data: { ...r.data, from: start.data.from, to: r.data.to, firstId: Number(start.id), level: start === r ? r.data.level : undefined } });
  }
  return out;
}

// ---------------------------------------------------------------- reading the feed

export interface Row {
  id: number | string;
  at: string | Date;
  kind: string;
  data: Record<string, unknown>;
}

const FIELD_LABEL: Record<string, string> = { hp_used: "Hit point", wp_used: "Willpower", ar_used: "Armour" };

/** The plain lines the tabletop wrote before facts were kept (conditions, scenes, journeys, Despair set by hand), for the roll feed only */
function legacyText(kind: string, d: Record<string, unknown>): string | null {
  if (typeof d.text === "string") return kind === "roll" ? `${d.name ?? "A Hero"}: ${d.text}` : d.text;
  if (kind === "vitals") return `${d.name ?? "A Hero"}: ${FIELD_LABEL[d.field as string] ?? "Slots"} slots used ${d.from} to ${d.to}${d.by === "gm" ? " (Games Master)" : ""}`;
  if (kind === "condition") {
    const list = Array.isArray(d.conditions) ? listConditions(d.conditions as string[]) : "";
    return list ? `${d.name} is now ${list}` : `${d.name} is no longer affected`;
  }
  if (kind === "scene") return d.name ? `Games Master opened the scene: ${d.name}` : "Games Master cleared the scene";
  if (kind === "despair") return d.source === "start" ? `Despair starts at ${d.value}` : `Games Master set Despair to ${d.value}`;
  return null;
}

/** Whoever made a change is not told about it: they just did it. For a Hero's own changes that is the owner; when the GM edits slots, it is the GM, and the owner is told. */
const notifies = (d: Record<string, unknown>, h: { owner?: string } | undefined, viewer: string) => {
  const by = typeof d.by === "string" ? d.by : h?.owner;
  return !(by && by === viewer);
};

/** One row, worded for this viewer. Entries from before facts were kept are plain lines, for the roll feed only. */
export function present(r: Row, viewer: string, names: boolean): FeedEvent | null {
  const d = r.data ?? {};
  const base = { id: Number(r.id), at: new Date(r.at).toISOString(), kind: r.kind };
  if (r.kind === "vitals-run") {
    const h = d.hero as { name?: string; owner?: string };
    const from = Number(d.from);
    const to = Number(d.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from === to) return null;
    const hero = { name: h?.name ?? "A Hero", owner: h?.owner ?? null };
    const left = Math.max(0, Number(d.max) - to);
    const level = oneOf(d.level, ["minor", "major", "severe", "massive"] as const);
    const fact: Fact =
      d.field === "wp_used"
        ? to > from ? { kind: "willpower_marked", hero, slots: to - from, left } : { kind: "willpower_cleared", hero, slots: from - to }
        : to > from ? { kind: "damage_taken", hero, slots: to - from, left, level } : { kind: "healed", hero, slots: from - to };
    const w = wordsFor(fact, viewer, { names });
    // Slots you tick by hand on your own sheet send you nothing, because you just did it. Everyone else is still told.
    return { ...base, key: `vit-${d.firstId ?? r.id}`, step: 1, title: w.title, body: w.body, avatar: typeof d.avatar === "string" ? d.avatar : null, notify: notifies(d, h, viewer) };
  }
  if ((r.kind === "roll" || r.kind === "event") && d.fact && typeof d.key === "string") {
    const h = d.hero as { name?: string; owner?: string } | undefined;
    const fact = { ...(d.fact as object), hero: { name: h?.name ?? "A Hero", owner: h?.owner ?? null } } as Fact;
    const w = wordsFor(fact, viewer, { names });
    return { ...base, key: d.key, step: Number(d.step) || 1, title: w.title, body: w.body, avatar: typeof d.avatar === "string" ? d.avatar : null, notify: notifies(d, h, viewer) };
  }
  const text = legacyText(r.kind, d);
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
  return joinVitals(rows as unknown as Row[], Date.now(), true).map((r) => present(r, viewer, names)).filter((e): e is FeedEvent => e !== null);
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
  const asc = [...(rows as unknown as Row[])].reverse();
  return joinVitals(asc, Date.now(), false).reverse().map((r) => present(r, viewer, names)).filter((e): e is FeedEvent => e !== null);
}

/** The newest entries of an adventure, newest first, one for each roll: what the tabletop's roll feed and the GM's log show first. */
export const feedRecent = (adventureId: string, viewer: string, limit = 50, run: Run = withDatabase): Promise<FeedEvent[]> => feedBefore(adventureId, viewer, Number.MAX_SAFE_INTEGER, limit, run);
