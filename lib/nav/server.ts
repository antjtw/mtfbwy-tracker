import { randomInt } from "node:crypto";
import galaxyData from "./galaxy.json";
import { Navigator } from "./engine";
import { ASTROGATION_EFFECT, mishapOutcome, resolveEvent, rollsFor, routeKey, type EventResult } from "./events";
import { defaultServiceAt, isServiceLevel, transitPlan, type ServiceLevel } from "./services";
import { ENCOUNTERS, MISHAPS, PATROLS, type SubTable } from "./tables";
import type { Galaxy, Grade, Route, RouteRequest } from "./types";
import type { Kind } from "../dyad";
import type { Executor } from "@/lib/migrate";
import { withDatabase } from "@/lib/pgExecutor";
import { logAdventure } from "@/lib/groups/dashboard";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

export const galaxy = galaxyData as unknown as Galaxy;
let shared: Navigator | null = null;
/** Built once per server process: setting it up takes about a second */
export const navigator = () => (shared ??= new Navigator(galaxy));

export interface NavState {
  currentSystem: string | null;
  shipId: string | null;
  pace: number;
  heat: number;
  showOdds: boolean;
  laneOverrides: Record<string, Grade | "closed">;
  unlocked: string[];
  serviceOverrides: Record<string, ServiceLevel>;
}
export interface ShipRow {
  id: string;
  name: string;
  hyperdrive: number;
  plotting: number;
  backupClass: number | null;
  weapons: string;
  notes: string;
}
export interface JourneyRow {
  id: string;
  shipId: string | null;
  mode: "ship" | "service";
  request: Record<string, unknown>;
  route: Route;
  status: "planned" | "travelling" | "interrupted" | "arrived" | "cancelled";
  progress: Progress;
  createdAt: string;
}
export interface RollResult {
  stretch: number;
  tier: string;
  d20: number;
  total: number;
  result: EventResult;
  sub?: { table: string; roll: number; title: string; text: string };
}
export interface Progress {
  /** The Astrogation result, once the crew has rolled it */
  astro?: { kind: Kind; modifier: number | null; auto: "quiet" | "mishap" | null };
  /** How many of the journey's d20 rolls have been made */
  rolled?: number;
  results?: RollResult[];
  /** Hours added or taken off by mishaps */
  extraHours?: number;
  /** Where the ship is when something has moved or stopped it */
  at?: string | null;
  /** An event has happened: no more rolls for this journey */
  event?: boolean;
  /** For a ticket: the next departure the Games Master has set, in hours from now */
  note?: string;
}

const DEFAULT_STATE: NavState = { currentSystem: null, shipId: null, pace: 1, heat: 0, showOdds: false, laneOverrides: {}, unlocked: [], serviceOverrides: {} };

export async function getState(aid: string, run: Run = withDatabase): Promise<NavState> {
  const r = (await run((x) => x.all("select * from v2.nav_state where adventure_id = $1::uuid", [aid])))[0];
  if (!r) return { ...DEFAULT_STATE };
  return {
    currentSystem: (r.current_system as string | null) ?? null,
    shipId: (r.ship_id as string | null) ?? null,
    pace: Number(r.pace),
    heat: Number(r.heat),
    showOdds: r.show_odds === true,
    laneOverrides: (r.lane_overrides as NavState["laneOverrides"]) ?? {},
    unlocked: (r.unlocked as string[]) ?? [],
    serviceOverrides: (r.service_overrides as NavState["serviceOverrides"]) ?? {},
  };
}

export async function saveState(aid: string, patch: Partial<NavState>, run: Run = withDatabase): Promise<NavState> {
  const next = { ...(await getState(aid, run)), ...patch };
  await run((x) =>
    x.all(
      `insert into v2.nav_state (adventure_id, current_system, ship_id, pace, heat, show_odds, lane_overrides, unlocked, service_overrides, updated_at)
       values ($1::uuid, $2, $3::uuid, $4, $5, $6, $7::jsonb, $8::text[], $9::jsonb, now())
       on conflict (adventure_id) do update set current_system = $2, ship_id = $3::uuid, pace = $4, heat = $5, show_odds = $6, lane_overrides = $7::jsonb, unlocked = $8::text[], service_overrides = $9::jsonb, updated_at = now()
       returning adventure_id`,
      [aid, next.currentSystem, next.shipId, next.pace, next.heat, next.showOdds, JSON.stringify(next.laneOverrides), next.unlocked, JSON.stringify(next.serviceOverrides)],
    ),
  );
  return next;
}

const toShip = (r: Record<string, unknown>): ShipRow => ({ id: r.id as string, name: r.name as string, hyperdrive: Number(r.hyperdrive), plotting: Number(r.plotting), backupClass: r.backup_class == null ? null : Number(r.backup_class), weapons: r.weapons as string, notes: r.notes as string });

export async function listShips(aid: string, run: Run = withDatabase): Promise<ShipRow[]> {
  return (await run((x) => x.all("select * from v2.ships where adventure_id = $1::uuid order by created_at", [aid]))).map(toShip);
}
export async function createShip(aid: string, s: Omit<ShipRow, "id">, run: Run = withDatabase): Promise<ShipRow> {
  const rows = await run((x) => x.all("insert into v2.ships (adventure_id, name, hyperdrive, plotting, backup_class, weapons, notes) values ($1::uuid, $2, $3, $4, $5, $6, $7) returning *", [aid, s.name, s.hyperdrive, s.plotting, s.backupClass, s.weapons, s.notes]));
  return toShip(rows[0]);
}
export async function updateShip(aid: string, id: string, s: Omit<ShipRow, "id">, run: Run = withDatabase): Promise<ShipRow | null> {
  const rows = await run((x) => x.all("update v2.ships set name = $3, hyperdrive = $4, plotting = $5, backup_class = $6, weapons = $7, notes = $8 where adventure_id = $1::uuid and id = $2::uuid returning *", [aid, id, s.name, s.hyperdrive, s.plotting, s.backupClass, s.weapons, s.notes]));
  return rows[0] ? toShip(rows[0]) : null;
}
export async function deleteShip(aid: string, id: string, run: Run = withDatabase): Promise<boolean> {
  const rows = await run((x) => x.all("delete from v2.ships where adventure_id = $1::uuid and id = $2::uuid returning id", [aid, id]));
  await run((x) => x.all("update v2.nav_state set ship_id = null where adventure_id = $1::uuid and ship_id = $2::uuid returning adventure_id", [aid, id]));
  return rows.length > 0;
}

const toJourney = (r: Record<string, unknown>): JourneyRow => ({ id: r.id as string, shipId: (r.ship_id as string | null) ?? null, mode: r.mode as JourneyRow["mode"], request: r.request as Record<string, unknown>, route: r.route as Route, status: r.status as JourneyRow["status"], progress: (r.progress as Progress) ?? {}, createdAt: new Date(r.created_at as string).toISOString() });

/** Journeys still open, plus the latest finished one, newest first */
export async function recentJourneys(aid: string, run: Run = withDatabase): Promise<JourneyRow[]> {
  return (await run((x) => x.all("select * from v2.journeys where adventure_id = $1::uuid order by created_at desc limit 6", [aid]))).map(toJourney);
}
export async function getJourney(aid: string, id: string, run: Run = withDatabase): Promise<JourneyRow | null> {
  const r = (await run((x) => x.all("select * from v2.journeys where adventure_id = $1::uuid and id = $2::uuid", [aid, id])))[0];
  return r ? toJourney(r) : null;
}
export async function createJourney(aid: string, by: string, j: { shipId: string | null; mode: "ship" | "service"; request: Record<string, unknown>; route: Route }, run: Run = withDatabase): Promise<JourneyRow> {
  // Only one course is set at a time: a new one replaces any that has not left yet
  await run((x) => x.all("update v2.journeys set status = 'cancelled', updated_at = now() where adventure_id = $1::uuid and status = 'planned' returning id", [aid]));
  const rows = await run((x) => x.all("insert into v2.journeys (adventure_id, ship_id, mode, request, route, created_by) values ($1::uuid, $2::uuid, $3, $4::jsonb, $5::jsonb, $6::uuid) returning *", [aid, j.shipId, j.mode, JSON.stringify(j.request), JSON.stringify(j.route), by]));
  return toJourney(rows[0]);
}
export async function saveJourney(aid: string, id: string, patch: { status?: JourneyRow["status"]; progress?: Progress; route?: Route; routeKey?: string }, run: Run = withDatabase): Promise<JourneyRow | null> {
  const rows = await run((x) =>
    x.all(
      "update v2.journeys set status = coalesce($3, status), progress = coalesce($4::jsonb, progress), route = coalesce($5::jsonb, route), route_key = coalesce($6, route_key), updated_at = now() where adventure_id = $1::uuid and id = $2::uuid returning *",
      [aid, id, patch.status ?? null, patch.progress ? JSON.stringify(patch.progress) : null, patch.route ? JSON.stringify(patch.route) : null, patch.routeKey ?? null],
    ),
  );
  return rows[0] ? toJourney(rows[0]) : null;
}
export async function flownRoutes(aid: string, run: Run = withDatabase): Promise<Set<string>> {
  return new Set((await run((x) => x.all("select route_key from v2.journeys where adventure_id = $1::uuid and route_key is not null", [aid]))).map((r) => r.route_key as string));
}

/** The Games Master's service levels over the map's defaults */
export function serviceFor(state: Pick<NavState, "serviceOverrides">) {
  const nav = navigator();
  return (id: string): ServiceLevel => {
    const o = state.serviceOverrides[id];
    return isServiceLevel(o) ? o : defaultServiceAt(nav, galaxy, id);
  };
}

export const apply = (state: NavState): Pick<RouteRequest, "laneOverrides" | "unlocked"> => ({ laneOverrides: state.laneOverrides, unlocked: state.unlocked });

/** Dice come from the server, so a player cannot choose their own roll */
export const d = (sides: number) => randomInt(1, sides + 1);

const SUB: Record<string, { name: string; table: SubTable }> = { mishap: { name: "mishap", table: MISHAPS }, patrol: { name: "patrol", table: PATROLS }, encounter: { name: "encounter", table: ENCOUNTERS } };

/** Plays out the next d20 of a journey. Returns the new progress, or an error in words. */
export function rollNext(j: JourneyRow, state: NavState): { progress: Progress; route: Route; status: JourneyRow["status"]; arrivedAt?: string } | { error: string } {
  const p: Progress = { ...j.progress, results: [...(j.progress.results ?? [])] };
  const stretches = rollsFor(j.route);
  const done = p.rolled ?? 0;
  if (p.event) return { error: "Something has already happened on this journey, so there are no more rolls." };
  if (j.status !== "travelling") return { error: "The ship has not left yet." };
  if (done >= stretches.length) return { error: "That is every roll for this journey. The crew can arrive." };
  const stretch = stretches[done];
  const modifier = typeof p.astro?.modifier === "number" ? p.astro.modifier : 0;
  const d20 = d(20);
  let result: EventResult = p.astro?.auto === "quiet" ? "quiet" : p.astro?.auto === "mishap" && done === 0 ? "mishap" : resolveEvent(stretch.tier, d20, modifier, state.heat);
  const row: RollResult = { stretch: done, tier: stretch.tier, d20, total: Math.max(1, d20 + modifier), result };
  let route = j.route;
  p.rolled = done + 1;
  if (result !== "quiet") {
    p.event = true;
    const sub = SUB[result];
    if (sub) {
      const roll = d(sub.table.die);
      const entry = sub.table.rows[roll - 1];
      row.sub = { table: sub.name, roll, title: entry.title, text: entry.text };
      if (result === "mishap" && entry.auto) {
        const out = mishapOutcome(navigator(), stretch, entry.auto, Math.random(), state.unlocked);
        p.extraHours = (p.extraHours ?? 0) + out.extraHours;
        if (out.at) p.at = out.at;
      }
    }
  }
  p.results!.push(row);
  const status: JourneyRow["status"] = p.at ? "interrupted" : "travelling";
  return { progress: p, route, status };
}

export const astroOutcome = (kind: Kind) => {
  const e = ASTROGATION_EFFECT[kind];
  return { kind, modifier: typeof e === "number" ? e : null, auto: typeof e === "number" ? null : e } as NonNullable<Progress["astro"]>;
};

export const routeKeyOf = (route: Route) => routeKey(route);

export async function feed(aid: string, actor: string | null, text: string) {
  await logAdventure(aid, actor, "nav", { text });
}

export { transitPlan };
