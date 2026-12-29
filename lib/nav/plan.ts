import { NoRouteError } from "./engine";
import { checksFor, difficultyFor, forecast, type EventResult } from "./events";
import { transitPlan, type Wait } from "./services";
import type { Preference, Route, Tier } from "./types";
import { galaxy, navigator, serviceFor, type NavState, type ShipRow } from "./server";

export interface PlanBody {
  from?: string;
  to?: string;
  via?: { id: string; stayHours?: number }[];
  avoid?: { tiers?: Tier[] };
  mode?: "ship" | "service";
  shipId?: string | null;
}

export interface Option {
  route: Route;
  preferences: Preference[];
  /** In words: how likely a quiet trip is */
  outlook: string;
  /** Chance of each result, for the Games Master (and players when it is switched on) */
  odds: Record<EventResult, number>;
  difficulty: number;
  waits?: Wait[];
  waitHours?: number;
  /** Route time plus any waiting for departures */
  totalWithWaits: number;
}

const word = (quiet: number) => (quiet >= 0.85 ? "Very likely quiet" : quiet >= 0.7 ? "Mostly quiet, mishaps possible" : quiet >= 0.55 ? "Even odds of company" : "Busy: patrols and trouble likely");

const TIERS: Tier[] = ["major", "minor", "open", "wild"];

/** Works out route options for a request. Errors come back in words a player can use. */
export function planOptions(body: PlanBody, state: NavState, ships: ShipRow[]): { options: Option[]; ship: ShipRow | null } | { error: string } {
  const nav = navigator();
  const from = body.from ?? state.currentSystem;
  if (!from) return { error: "The Games Master has not said where the crew is yet." };
  const to = body.to;
  if (!to) return { error: "Choose where to go." };
  const a = nav.systems.get(from);
  const b = nav.systems.get(to);
  if (!a || !b) return { error: "That system is not on the map." };
  if (from === to) return { error: "You are already there. Choose somewhere else." };
  const unlocked = state.unlocked;
  if (b.locked && !unlocked.includes(b.id)) return { error: `${b.name} can't be plotted to.` };
  const via = (body.via ?? []).slice(0, 6).filter((v) => nav.systems.has(v.id)).map((v) => ({ id: v.id, stayHours: Math.max(0, Math.min(24 * 60, Number(v.stayHours) || 0)) }));
  const lockedVia = via.find((v) => nav.systems.get(v.id)!.locked && !unlocked.includes(v.id));
  if (lockedVia) return { error: `${nav.systems.get(lockedVia.id)!.name} can't be plotted to.` };
  const avoid = { tiers: (body.avoid?.tiers ?? []).filter((t): t is Tier => TIERS.includes(t)) };
  const base = { from, to, via, avoid, laneOverrides: state.laneOverrides, unlocked };
  const decorate = (route: Route, preferences: Preference[], extra?: Partial<Option>): Option => {
    const checks = checksFor(route);
    const odds = forecast(checks, 0, state.heat);
    const waitHours = extra?.waitHours ?? 0;
    return { route, preferences, outlook: word(odds.quiet), odds, difficulty: difficultyFor(checks), totalWithWaits: route.totalHours + waitHours, ...extra };
  };
  try {
    if (body.mode === "service") {
      const r = transitPlan(nav, base, serviceFor(state));
      if ("reason" in r) return { error: r.reason };
      return { options: [decorate(r.plan.route, ["fastest"], { waits: r.plan.waits, waitHours: r.plan.waitHours })], ship: null };
    }
    const ship = ships.find((s) => s.id === body.shipId) ?? null;
    if (!ship) return { error: "Choose a ship, or take a public service." };
    const found = nav.options({ ...base, ship: { hyperdriveClass: ship.hyperdrive, plotting: ship.plotting } });
    return { options: found.map((o) => decorate(o.route, o.preferences)), ship };
  } catch (e) {
    if (e instanceof NoRouteError) return { error: avoid.tiers.length ? "Avoiding those roads leaves no way through." : `There is no route from ${a.name} to ${b.name}.` };
    throw e;
  }
}

export { galaxy };
