import type { Navigator } from "./engine";
import type { Galaxy, Route, RouteRequest } from "./types";

/**
 * Public transport for a crew with no ship: scheduled services between systems. How often one leaves depends on how busy the system is.
 * A trade-route hub has a liner every half hour; a backwater might see one a month. The Games Master can set any system's service.
 */
export type ServiceLevel = "hub" | "frequent" | "regular" | "weekly" | "monthly" | "none";

/** Hours between departures */
export const INTERVAL_HOURS: Record<ServiceLevel, number | null> = { hub: 0.5, frequent: 3, regular: 24 / 3, weekly: 24 * 7, monthly: 24 * 30, none: null };
export const SERVICE_LABEL: Record<ServiceLevel, string> = {
  hub: "Every half hour",
  frequent: "About every 3 hours",
  regular: "Three a day",
  weekly: "Once a week",
  monthly: "Once a month",
  none: "No service",
};
export const SERVICE_LEVELS = Object.keys(INTERVAL_HOURS) as ServiceLevel[];
export const isServiceLevel = (v: unknown): v is ServiceLevel => typeof v === "string" && (SERVICE_LEVELS as string[]).includes(v);

const BUSY = new Set(["Core", "Deep Core", "Colonies", "Inner Rim"]);

/** What the map says about a system's service, before the Games Master changes it */
export function defaultService(g: Galaxy, systemId: string, lanes: { major: boolean; minor: boolean }): ServiceLevel {
  const s = g.systems.find((x) => x.id === systemId);
  if (!s) return "none";
  if (s.region === "Wild Space" || s.region === "Unknown Regions") return "none";
  if (lanes.major) return BUSY.has(s.region) ? "frequent" : "regular";
  if (lanes.minor) return "weekly";
  return "monthly";
}

/** The default service at a system, read off the navigator's lanes */
export function defaultServiceAt(nav: Navigator, g: Galaxy, systemId: string): ServiceLevel {
  const tiers = nav.lanesAt(systemId).map((l) => nav.lanes.get(l)?.tier);
  return defaultService(g, systemId, { major: tiers.includes("major"), minor: tiers.includes("minor") });
}

export interface Wait {
  at: string;
  level: ServiceLevel;
  /** Average wait for the next departure, in hours */
  averageHours: number;
  /** The longest it could be */
  worstHours: number;
}

export interface TransitPlan {
  route: Route;
  waits: Wait[];
  waitHours: number;
  totalHours: number;
}

export type ServiceAt = (systemId: string) => ServiceLevel;

/** A ticket from one system to another: the fastest way at liner speed (Class 1), plus the wait for each departure along the way. Null with `reason` when nothing runs. */
export function transitPlan(nav: Navigator, req: Omit<RouteRequest, "ship" | "preference">, serviceAt: ServiceAt): { plan: TransitPlan } | { reason: string } {
  const route = nav.route({ ...req, ship: { hyperdriveClass: 1 }, preference: "fastest" });
  // A fresh departure is needed at the start and wherever the trip changes lane
  const boards = route.legs.map((l) => l.from);
  const waits: Wait[] = [];
  for (const at of boards) {
    const level = serviceAt(at);
    const gap = INTERVAL_HOURS[level];
    if (gap === null) return { reason: `No service leaves ${(nav.systems.get(at)?.name ?? at)}. A ship would have to come to them.` };
    waits.push({ at, level, averageHours: gap / 2, worstHours: gap });
  }
  const waitHours = waits.reduce((n, w) => n + w.averageHours, 0);
  return { plan: { route, waits, waitHours, totalHours: route.totalHours + waitHours } };
}
