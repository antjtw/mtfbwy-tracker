/*
 * Hyperspace events. A d20 per check, low is trouble. Pure functions: the caller supplies the dice.
 */
import type { Kind } from "../dyad";
import type { Navigator } from "./engine";
import type { TableRow } from "./tables";
import type { Leg, Route, Tier } from "./types";

export type EventResult = "mishap" | "patrol" | "pirates" | "encounter" | "quiet";

/** Highest d20 total that gives each result, in order. Anything above the last is quiet. */
export const EVENT_TABLE: Record<Tier, [EventResult, number][]> = {
  major: [["mishap", 1], ["patrol", 4]],
  minor: [["mishap", 1], ["patrol", 2], ["pirates", 3], ["encounter", 4]],
  open: [["mishap", 2], ["encounter", 3]],
  wild: [["mishap", 3], ["encounter", 5]],
};

/** What the journey's Astrogation roll does: a number added to every d20, "quiet" for no rolls at all, or "mishap" for a certain mishap on the first stretch */
export const ASTROGATION_EFFECT: Record<Kind, number | "quiet" | "mishap"> = {
  major_critical_success: "quiet",
  minor_critical_success: 3,
  success_with_balance: 2,
  success_with_despair: 0,
  failure_with_balance: -1,
  failure_with_despair: -3,
  major_critical_failure: "mishap",
};

export const ASTROGATION_DIFFICULTY: Record<Tier, number> = { major: 12, minor: 14, open: 16, wild: 18 };

/** Squares covered per check. A longer stretch in the same kind of space checks again. */
export const CHECK_EVERY: Record<Tier, number> = { major: 10, minor: 10, open: 5, wild: 5 };
/** Shorter stretches than this are too brief to check, unless they are the whole trip */
export const SHORTEST_CHECK = 1;

const ORDER: Tier[] = ["major", "minor", "open", "wild"];

/** One run in the same kind of space. Changing from one major lane to another doesn't start a new one. */
export interface Stretch {
  tier: Tier;
  squares: number;
  hours: number;
  legs: Leg[];
  /** Systems passed, in order, ends included */
  through: string[];
}

export function stretchesOf(route: Pick<Route, "legs">): Stretch[] {
  const out: Stretch[] = [];
  for (const leg of route.legs) {
    let last = out[out.length - 1];
    if (last?.tier !== leg.tier) out.push((last = { tier: leg.tier, squares: 0, hours: 0, legs: [], through: [leg.from] }));
    last.squares += leg.squares;
    last.hours += leg.hours;
    last.legs.push(leg);
    last.through.push(...leg.through.slice(1));
  }
  return out;
}

/** The stretches that get a d20, each repeated once per roll */
export function rollsFor(route: Pick<Route, "legs">): Stretch[] {
  const all = stretchesOf(route);
  const real = all.filter((s) => s.squares >= SHORTEST_CHECK);
  const counted = real.length ? real : [...all].sort((x, y) => y.squares - x.squares).slice(0, 1);
  return counted.flatMap((s) => Array<Stretch>(1 + Math.floor(s.squares / CHECK_EVERY[s.tier])).fill(s));
}

/** The kind of space for each d20 a route needs */
export const checksFor = (route: Pick<Route, "legs">): Tier[] => rollsFor(route).map((s) => s.tier);

/** Same roads, either direction. Save this when a trip ends quietly: a crew doesn't roll again on a route it knows. */
export const routeKey = (route: Pick<Route, "legs">): string => {
  const there = route.legs.map((l) => `${l.from}>${l.laneId ?? "open"}>${l.to}`).join("|");
  const back = [...route.legs].reverse().map((l) => `${l.to}>${l.laneId ?? "open"}>${l.from}`).join("|");
  return there < back ? there : back;
};

const pick = <T>(list: T[], chance: number): T => {
  if (!list.length) throw new Error("Nothing to pick from");
  if (!(chance >= 0 && chance < 1)) throw new RangeError(`chance must be from 0 up to 1, got ${chance}`);
  return list[Math.floor(chance * list.length)];
};

/** Where the ship is when something pulls it out: one of the systems this stretch passes. `chance` is a random number from 0 up to 1. */
export const interruptedAt = (stretch: Stretch, chance: number): string => pick(stretch.through, chance);

export interface MishapOutcome {
  /** Added to the journey's hours. Negative for a lucky slip. */
  extraHours: number;
  /** Where the ship ends up, when the mishap moves it. Plot a new route from here. */
  at: string | null;
}

/** What a mapped mishap does to the trip. Rows without `auto` are for the table to play out. */
export function mishapOutcome(nav: Navigator, stretch: Stretch, auto: NonNullable<TableRow["auto"]>, chance: number, unlocked: string[] = []): MishapOutcome {
  switch (auto) {
    case "double-stretch":
      return { extraHours: stretch.hours, at: null };
    case "halve-stretch":
      return { extraHours: -stretch.hours / 2, at: null };
    case "random-system": {
      const near = nav.systemsWithin(interruptedAt(stretch, chance), 2, unlocked);
      return { extraHours: 0, at: near.length ? pick(near, (chance * 997) % 1) : interruptedAt(stretch, chance) };
    }
    case "overshoot": {
      const leg = stretch.legs[stretch.legs.length - 1];
      return { extraHours: 0, at: nav.beyond(leg, unlocked) };
    }
  }
}

export const difficultyFor = (checks: Tier[]) => ASTROGATION_DIFFICULTY[ORDER[Math.max(0, ...checks.map((t) => ORDER.indexOf(t)))]];

/** `heat` widens the patrol range on lanes, for a wanted crew or occupied space */
export function resolveEvent(tier: Tier, d20: number, modifier = 0, heat = 0): EventResult {
  if (!Number.isInteger(d20) || d20 < 1 || d20 > 20) throw new RangeError(`d20 must be 1 to 20, got ${d20}`);
  const total = Math.max(1, d20 + modifier);
  let shift = 0;
  for (const [result, top] of EVENT_TABLE[tier]) {
    if (result === "patrol") shift = heat;
    if (total <= top + shift) return result;
  }
  return "quiet";
}

/** The chance of each result for the whole journey, stopping at the first event */
export function forecast(checks: Tier[], modifier = 0, heat = 0): Record<EventResult, number> {
  const out: Record<EventResult, number> = { mishap: 0, patrol: 0, pirates: 0, encounter: 0, quiet: 0 };
  let still = 1;
  for (const tier of checks) {
    let quiet = 0;
    for (let d = 1; d <= 20; d++) {
      const r = resolveEvent(tier, d, modifier, heat);
      if (r === "quiet") quiet++;
      else out[r] += still / 20;
    }
    still *= quiet / 20;
  }
  out.quiet = still;
  return out;
}
