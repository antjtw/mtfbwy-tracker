/*
 * Hyperspace route engine. Pure functions, no DOM, no database.
 * A route is a chain of straight jumps. Each jump costs hyperspace time (distance x crowding x class) plus plotting time.
 */
import type { Galaxy, Lane, Leg, NavSettings, Preference, Route, RouteRequest, Ship, System, Tier } from "./types";
import { DEFAULT_SETTINGS } from "./settings";

type Point = [number, number];
interface Hop {
  to: string;
  tier: Tier;
  laneId: string | null;
  squares: number;
  /** Squares multiplied by crowding along the way */
  effort: number;
  jumps: number;
  plot: number;
}
interface LaneStop {
  id: string;
  index: number;
}

/** How close to a lane (map pixels) a system must be to count as on it: the edge of its marker */
const ON_LANE = 10;
const WILD = new Set(["Wild Space", "Unknown Regions"]);

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const at = (s: System): Point => [s.x, s.y];

export class NoRouteError extends Error {
  constructor(public from: string, public to: string) {
    super(`No route from ${from} to ${to}`);
    this.name = "NoRouteError";
  }
}

/** Where a ship must drop out and re-aim along a lane: the longest straight jumps that stay inside the charted corridor */
export function jumpPoints(path: Point[], corridor: number, maxJump: number): number[] {
  const breaks: number[] = [];
  let start = 0;
  while (start < path.length - 1) {
    let end = start + 1;
    for (let next = start + 1; next < path.length; next++) {
      const a = path[start];
      const b = path[next];
      const len = dist(a, b);
      if (len > maxJump) break;
      let inside = true;
      for (let i = start + 1; i < next && inside; i++) {
        const off = len === 0 ? dist(a, path[i]) : Math.abs((path[i][0] - a[0]) * (b[1] - a[1]) - (path[i][1] - a[1]) * (b[0] - a[0])) / len;
        inside = off <= corridor;
      }
      if (!inside) break;
      end = next;
    }
    if (end < path.length - 1) breaks.push(end);
    start = end;
  }
  return breaks;
}

export class Navigator {
  readonly systems = new Map<string, System>();
  readonly lanes = new Map<string, Lane>();
  readonly settings: NavSettings;
  private readonly stops = new Map<string, LaneStop[]>();
  private readonly paths = new Map<string, Point[]>();
  private readonly efforts = new Map<string, { squares: number[]; effort: number[] }>();
  private readonly space = new Map<string, Hop[]>();
  private readonly nebulae: Point[];

  constructor(private readonly galaxy: Galaxy, settings: Partial<NavSettings> = {}) {
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
    for (const s of galaxy.systems) this.systems.set(s.id, s);
    this.nebulae = galaxy.systems.filter((s) => s.kind === "nebula").map(at);
    for (const lane of galaxy.lanes) this.addLane(lane);
    this.buildSpace();
  }

  /** 1 in open space, rising smoothly towards the galactic centre. There are no region borders in this. */
  crowdingAt(p: Point): number {
    const squares = dist(p, this.galaxy.galacticCentre) / this.galaxy.units.square;
    return 1 + this.settings.crowding * Math.exp(-squares / this.settings.crowdingFalloff);
  }

  private addLane(lane: Lane) {
    this.lanes.set(lane.id, lane);
    const { square } = this.galaxy.units;
    // Resample so distances and crowding are even along the lane
    const path: Point[] = [lane.path[0]];
    for (let i = 1; i < lane.path.length; i++) {
      const [a, b] = [lane.path[i - 1], lane.path[i]];
      const n = Math.max(1, Math.ceil(dist(a, b) / 4));
      for (let k = 1; k <= n; k++) path.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    const squares = [0];
    const effort = [0];
    for (let i = 1; i < path.length; i++) {
      const d = dist(path[i - 1], path[i]) / square;
      squares.push(squares[i - 1] + d);
      effort.push(effort[i - 1] + d * this.crowdingAt(path[i]));
    }
    const stops: LaneStop[] = [];
    for (const s of this.galaxy.systems) {
      let best = Infinity;
      let index = 0;
      path.forEach((p, i) => {
        const d = dist(p, at(s));
        if (d < best) [best, index] = [d, i];
      });
      if (best <= ON_LANE) stops.push({ id: s.id, index });
    }
    stops.sort((a, b) => a.index - b.index);
    this.paths.set(lane.id, path);
    this.efforts.set(lane.id, { squares, effort });
    this.stops.set(lane.id, stops);
  }

  /** Jumps between systems with no lane: short, careful and slow */
  private buildSpace() {
    const { square } = this.galaxy.units;
    const all = this.galaxy.systems;
    for (const s of all) this.space.set(s.id, []);
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const [a, b] = [all[i], all[j]];
        const wild = WILD.has(a.region) || WILD.has(b.region);
        const rule = wild ? this.settings.wild : this.settings.open;
        const squares = dist(at(a), at(b)) / square;
        if (squares > rule.reach) continue;
        let crowd = 0;
        const samples = [0.1, 0.3, 0.5, 0.7, 0.9];
        for (const t of samples) crowd += this.crowdingAt([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t]) / samples.length;
        if (this.crossesNebula(at(a), at(b))) crowd *= this.settings.nebula.slow;
        const hop = { tier: (wild ? "wild" : "open") as Tier, laneId: null, squares, effort: squares * crowd, jumps: Math.max(1, Math.ceil((squares * crowd) / rule.jump)), plot: rule.plot };
        this.space.get(a.id)!.push({ ...hop, to: b.id });
        this.space.get(b.id)!.push({ ...hop, to: a.id });
      }
    }
  }

  private crossesNebula(a: Point, b: Point): boolean {
    const len2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
    if (len2 === 0) return false;
    const radius = this.settings.nebula.radius * this.galaxy.units.square;
    return this.nebulae.some((n) => {
      const t = ((n[0] - a[0]) * (b[0] - a[0]) + (n[1] - a[1]) * (b[1] - a[1])) / len2;
      return t > 0 && t < 1 && dist(n, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) < radius;
    });
  }

  /** Lanes a system sits on */
  lanesAt(id: string): string[] {
    return [...this.stops].filter(([, stops]) => stops.some((s) => s.id === id)).map(([lane]) => lane);
  }

  /** Unlocked systems within a distance, nearest first */
  systemsWithin(id: string, squares: number, unlocked: string[] = []): string[] {
    const here = at(this.systems.get(id)!);
    const reach = squares * this.galaxy.units.square;
    return this.galaxy.systems
      .filter((s) => s.id !== id && (!s.locked || unlocked.includes(s.id)) && dist(here, at(s)) <= reach)
      .sort((a, b) => dist(here, at(a)) - dist(here, at(b)))
      .map((s) => s.id);
  }

  /** The next system past the end of a leg: along the lane, or straight ahead without one. Null at the edge of the map. */
  beyond(leg: Leg, unlocked: string[] = []): string | null {
    if (leg.laneId) {
      const stops = this.stops.get(leg.laneId)!.map((s) => s.id);
      const end = stops.indexOf(leg.to);
      const next = stops[end + Math.sign(end - stops.indexOf(leg.from))];
      if (next) return next;
    }
    const to = at(this.systems.get(leg.to)!);
    const from = at(this.systems.get(leg.through[leg.through.length - 2] ?? leg.from)!);
    const ahead = this.systemsWithin(leg.to, 2, unlocked).filter((id) => {
      const p = at(this.systems.get(id)!);
      const len = dist(from, to) * dist(to, p);
      return len > 0 && ((to[0] - from[0]) * (p[0] - to[0]) + (to[1] - from[1]) * (p[1] - to[1])) / len > 0.5;
    });
    return ahead[0] ?? null;
  }

  private hops(req: RouteRequest) {
    const { square } = this.galaxy.units;
    const byNode = new Map<string, Hop[]>();
    const avoidTier = new Set(req.avoid?.tiers ?? []);
    const avoidLane = new Set(req.avoid?.lanes ?? []);
    for (const lane of this.lanes.values()) {
      const grade = req.laneOverrides?.[lane.id] ?? lane.grade;
      if (grade === "closed" || avoidLane.has(lane.id) || avoidTier.has(lane.tier)) continue;
      const rule = this.settings.grades[grade];
      const breaks = jumpPoints(this.paths.get(lane.id)!, rule.corridor * square, rule.maxJump * square);
      const { squares, effort } = this.efforts.get(lane.id)!;
      const stops = this.stops.get(lane.id)!;
      for (let i = 1; i < stops.length; i++) {
        const [a, b] = [stops[i - 1], stops[i]];
        const hop = { tier: lane.tier as Tier, laneId: lane.id, squares: squares[b.index] - squares[a.index], effort: effort[b.index] - effort[a.index], jumps: breaks.filter((k) => k > a.index && k <= b.index).length, plot: rule.plot };
        for (const [from, to] of [[a.id, b.id], [b.id, a.id]]) {
          const key = `${from}|${lane.id}`;
          if (!byNode.has(key)) byNode.set(key, []);
          byNode.get(key)!.push({ ...hop, to });
        }
      }
    }
    return byNode;
  }

  /** The best route for one preference. Throws NoRouteError when there isn't one. */
  route(req: RouteRequest): Route {
    const preference = req.preference ?? "fastest";
    const unlocked = new Set(req.unlocked ?? []);
    const points = [req.from, ...(req.via ?? []).map((v) => v.id), req.to];
    for (const id of points) if (!this.systems.has(id)) throw new Error(`Unknown system: ${id}`);
    const laneHops = this.hops(req);
    const blocked = new Set([...(req.avoid?.systems ?? []), ...this.galaxy.systems.filter((s) => s.locked && !unlocked.has(s.id) && s.id !== req.from).map((s) => s.id)]);
    const legs: Leg[] = [];
    for (let i = 1; i < points.length; i++) legs.push(...this.search(points[i - 1], points[i], req.ship, preference, laneHops, blocked, new Set(req.avoid?.tiers ?? [])));
    const travelHours = legs.reduce((n, l) => n + l.hours, 0);
    const stopHours = (req.via ?? []).reduce((n, v) => n + (v.stayHours ?? 0), 0);
    return {
      preference,
      legs,
      squares: legs.reduce((n, l) => n + l.squares, 0),
      jumps: legs.reduce((n, l) => n + l.jumps, 0),
      travelHours,
      stopHours,
      totalHours: travelHours + stopHours,
      fullRests: Math.floor(travelHours / 24),
    };
  }

  /** "Go via" a lane: the system on it that makes the shortest trip. Null when none of them can be reached. */
  bestStopOn(laneId: string, req: Omit<RouteRequest, "via">): string | null {
    let best: { id: string; hours: number } | null = null;
    for (const { id } of this.stops.get(laneId) ?? []) {
      try {
        const hours = this.route({ ...req, via: [{ id }] }).travelHours;
        if (!best || hours < best.hours) best = { id, hours };
      } catch (e) {
        if (!(e instanceof NoRouteError)) throw e;
      }
    }
    return best?.id ?? null;
  }

  /** Fastest, safest and quietest together, with duplicates merged */
  options(req: Omit<RouteRequest, "preference">): { route: Route; preferences: Preference[] }[] {
    const found: { route: Route; preferences: Preference[]; key: string }[] = [];
    for (const preference of ["fastest", "safest", "quietest"] as Preference[]) {
      const route = this.route({ ...req, preference });
      const key = route.legs.map((l) => `${l.laneId}:${l.from}:${l.to}`).join(">");
      const same = found.find((f) => f.key === key);
      if (same) same.preferences.push(preference);
      else found.push({ route, preferences: [preference], key });
    }
    return found.map(({ route, preferences }) => ({ route, preferences }));
  }

  /** Dijkstra over (system, lane) pairs, so changing lanes costs a new plot */
  private search(from: string, to: string, ship: Ship, pref: Preference, laneHops: Map<string, Hop[]>, blocked: Set<string>, avoidTier: Set<Tier>): Leg[] {
    if (from === to) return [];
    if (blocked.has(to)) throw new NoRouteError(from, to);
    const { hoursPerSquare, pace, weights } = this.settings;
    const plotting = ship.plotting ?? 1;
    const start = `${from}|`;
    const best = new Map<string, number>([[start, 0]]);
    const came = new Map<string, { prev: string; hop: Hop | null; plots: number }>();
    const heap = new Heap();
    heap.push(start, 0);
    const done = new Set<string>();
    const relax = (node: string, next: string, cost: number, hop: Hop | null, plots: number) => {
      if (cost < (best.get(next) ?? Infinity) - 1e-9) {
        best.set(next, cost);
        came.set(next, { prev: node, hop, plots });
        heap.push(next, cost);
      }
    };
    for (let item = heap.pop(); item; item = heap.pop()) {
      const node = item.key;
      if (done.has(node)) continue;
      done.add(node);
      const cost = best.get(node)!;
      const [id, laneId] = node.split("|");
      if (id === to && laneId === "") break;
      if (laneId === "") {
        for (const lane of this.lanesAtCached(id)) {
          const first = laneHops.get(`${id}|${lane}`)?.[0];
          if (first) relax(node, `${id}|${lane}`, cost + first.plot * plotting * weights[pref][first.tier], null, first.plot);
        }
        for (const hop of this.space.get(id)!) {
          if (blocked.has(hop.to) || avoidTier.has(hop.tier)) continue;
          relax(node, `${hop.to}|`, cost + (hop.effort * hoursPerSquare * ship.hyperdriveClass + hop.jumps * hop.plot * plotting) * weights[pref][hop.tier], hop, 0);
        }
      } else {
        relax(node, `${id}|`, cost, null, 0);
        for (const hop of laneHops.get(node) ?? []) {
          if (blocked.has(hop.to)) continue;
          relax(node, `${hop.to}|${laneId}`, cost + (hop.effort * hoursPerSquare * ship.hyperdriveClass + hop.jumps * hop.plot * plotting) * weights[pref][hop.tier], hop, 0);
        }
      }
    }
    const end = `${to}|`;
    if (!came.has(end)) throw new NoRouteError(from, to);
    const steps: { prev: string; hop: Hop | null; plots: number }[] = [];
    for (let n = end; n !== start; n = came.get(n)!.prev) steps.unshift(came.get(n)!);
    const legs: Leg[] = [];
    let boarding = 0;
    for (const { prev, hop, plots } of steps) {
      if (plots) boarding = plots;
      if (!hop) continue;
      const here = prev.split("|")[0];
      let leg = legs[legs.length - 1];
      if (!leg || leg.tier !== hop.tier || leg.laneId !== hop.laneId || boarding) {
        leg = { tier: hop.tier, laneId: hop.laneId, from: here, to: hop.to, squares: 0, jumps: boarding ? 1 : 0, hyperspaceHours: 0, plottingHours: (boarding * plotting) / pace, hours: 0, through: [here] };
        legs.push(leg);
        boarding = 0;
      }
      leg.to = hop.to;
      leg.through.push(hop.to);
      leg.squares += hop.squares;
      leg.jumps += hop.jumps;
      leg.hyperspaceHours += (hop.effort * hoursPerSquare * ship.hyperdriveClass) / pace;
      leg.plottingHours += (hop.jumps * hop.plot * plotting) / pace;
      leg.hours = leg.hyperspaceHours + leg.plottingHours;
    }
    return legs;
  }

  private readonly laneCache = new Map<string, string[]>();
  private lanesAtCached(id: string): string[] {
    let lanes = this.laneCache.get(id);
    if (!lanes) this.laneCache.set(id, (lanes = this.lanesAt(id)));
    return lanes;
  }
}

class Heap {
  private items: { key: string; cost: number }[] = [];
  push(key: string, cost: number) {
    const a = this.items;
    a.push({ key, cost });
    for (let i = a.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (a[p].cost <= a[i].cost) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    if (!a.length) return undefined;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        const [l, r] = [2 * i + 1, 2 * i + 2];
        let m = i;
        if (l < a.length && a[l].cost < a[m].cost) m = l;
        if (r < a.length && a[r].cost < a[m].cost) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}
