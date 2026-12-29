import { beforeAll, describe, expect, it } from "vitest";
import data from "./galaxy.json";
import { jumpPoints, Navigator, NoRouteError } from "./engine";
import { checksFor, difficultyFor, forecast, interruptedAt, mishapOutcome, resolveEvent, routeKey, stretchesOf } from "./events";
import { ENCOUNTERS, MISHAPS, PATROLS } from "./tables";
import type { Galaxy, Tier } from "./types";

const galaxy = data as unknown as Galaxy;
const S = { naboo: "naboo", tatooine: "tatooine", coruscant: "coruscant", alderaan: "alderaan", scarif: "scarif", yavin: "yavin", kal: "kalshebbol", bonadan: "bonadan" };
let nav: Navigator;
beforeAll(() => { nav = new Navigator(galaxy); });
const go = (from: string, to: string, hyperdriveClass = 1, more = {}) => nav.route({ from, to, ship: { hyperdriveClass }, ...more });

describe("galaxy data", () => {
  it("has 1,001 systems and 75 lanes with unique ids", () => {
    expect(galaxy.systems).toHaveLength(1001);
    expect(galaxy.lanes).toHaveLength(75);
    expect(new Set(galaxy.systems.map((s) => s.id)).size).toBe(1001);
    expect(new Set(galaxy.lanes.map((l) => l.id)).size).toBe(75);
  });
  it("puts every system in the grid square its position says", () => {
    for (const s of galaxy.systems) expect(s.grid).toBe(`${String.fromCharCode(65 + Math.floor(s.x / 145))}-${Math.floor(s.y / 145) + 1}`);
  });
});

describe("jumps", () => {
  it("needs no re-aiming on a straight lane, and more on a bent one", () => {
    expect(jumpPoints([[0, 0], [50, 0], [100, 0]], 5, 1000)).toEqual([]);
    expect(jumpPoints([[0, 0], [100, 0], [100, 100]], 5, 1000)).toEqual([1]);
  });
});

describe("routes (Class 1, hours)", () => {
  it.each([
    [S.coruscant, S.alderaan, 19.1],
    [S.coruscant, S.tatooine, 82.1],
    [S.naboo, S.tatooine, 38.3],
    [S.scarif, S.yavin, 124.2],
    [S.kal, S.bonadan, 161.1],
  ])("%s to %s", (a, b, hours) => expect(go(a, b).travelHours).toBeCloseTo(hours, 0));

  it("is the same length both ways", () => expect(go(S.tatooine, S.coruscant).squares).toBeCloseTo(go(S.coruscant, S.tatooine).squares, 5));
  it("a slower class never arrives sooner", () => {
    const t = [0.5, 1, 2, 3, 4].map((c) => go(S.scarif, S.yavin, c).travelHours);
    expect([...t].sort((a, b) => a - b)).toEqual(t);
  });
  it("different drives can take different roads", () => {
    const lanes = (c: number) => go(S.kal, S.bonadan, c).legs.map((l) => l.laneId);
    expect(lanes(0.5)).toEqual(["rimma-trade-route", "hydian-way"]);
    expect(lanes(2)).not.toEqual(lanes(0.5));
  });
  it("adds stops and the time spent at them", () => {
    const r = go(S.naboo, "corellia", 2, { via: [{ id: S.tatooine, stayHours: 24 }, { id: "nal-hutta", stayHours: 48 }] });
    expect(r.stopHours).toBe(72);
    expect(r.legs.some((l) => l.to === S.tatooine)).toBe(true);
    expect(r.totalHours).toBeCloseTo(r.travelHours + 72, 5);
  });
  it("goes via a lane", () => {
    const id = nav.bestStopOn("triffis", { from: S.naboo, to: S.tatooine, ship: { hyperdriveClass: 1 } });
    expect(id).toBeNull();
    const stop = nav.bestStopOn("rimma-trade-route", { from: S.naboo, to: S.coruscant, ship: { hyperdriveClass: 1 } })!;
    expect(nav.lanesAt(stop)).toContain("rimma-trade-route");
  });
  it("goes round a closed lane, and takes longer", () => {
    const r = go(S.coruscant, S.tatooine, 1, { laneOverrides: { "corellian-run": "closed" } });
    expect(r.legs.some((l) => l.laneId === "corellian-run")).toBe(false);
    expect(r.travelHours).toBeGreaterThan(go(S.coruscant, S.tatooine).travelHours);
  });
  it("downgrading a lane slows it", () => expect(go(S.naboo, S.tatooine, 1, { laneOverrides: { "kessar-llanic": "D", "kol-iben-llanic": "D" } }).travelHours).toBeGreaterThan(go(S.naboo, S.tatooine).travelHours));
  it("film speed is six times quicker", () => expect(new Navigator(galaxy, { pace: 6 }).route({ from: S.coruscant, to: S.tatooine, ship: { hyperdriveClass: 1 } }).travelHours * 6).toBeCloseTo(go(S.coruscant, S.tatooine).travelHours, 5));
  it("won't plot to a locked system until it's unlocked", () => {
    expect(() => go(S.coruscant, "exegol")).toThrow(NoRouteError);
    expect(go(S.coruscant, "exegol", 1, { unlocked: ["exegol"] }).legs.at(-1)!.tier).toBe("wild");
  });
  it("reaches every system that isn't locked", () => {
    for (const s of galaxy.systems) if (!s.locked && s.id !== S.coruscant) expect(() => go(S.coruscant, s.id)).not.toThrow();
  }, 60_000);
});

describe("events", () => {
  it("covers every face of the d20 in every kind of space", () => {
    const count = (tier: Tier, want: string) => Array.from({ length: 20 }, (_, i) => resolveEvent(tier, i + 1)).filter((r) => r === want).length;
    expect([count("major", "quiet"), count("minor", "quiet"), count("open", "quiet"), count("wild", "quiet")]).toEqual([16, 16, 17, 15]);
    expect([count("major", "patrol"), count("minor", "patrol"), count("open", "patrol"), count("wild", "patrol")]).toEqual([3, 1, 0, 0]);
    expect([count("major", "mishap"), count("minor", "mishap"), count("open", "mishap"), count("wild", "mishap")]).toEqual([1, 1, 2, 3]);
  });
  it("heat widens patrols on lanes only", () => {
    expect(resolveEvent("major", 6, 0, 2)).toBe("patrol");
    expect(resolveEvent("open", 5, 0, 2)).toBe("quiet");
  });
  it("one check for a short trip, more for a long one", () => {
    expect(checksFor(go(S.coruscant, S.tatooine))).toEqual(["major"]);
    expect(checksFor(go(S.kal, S.bonadan))).toEqual(["major", "major", "major"]);
    expect(difficultyFor(checksFor(go(S.scarif, S.yavin)))).toBe(16);
  });
  it("forecasts add up to 1", () => expect(Object.values(forecast(["major", "open"], -1, 2)).reduce((a, b) => a + b)).toBeCloseTo(1, 10));
  it("has a row for every face of each sub-table", () => { for (const t of [MISHAPS, PATROLS, ENCOUNTERS]) expect(t.rows).toHaveLength(t.die); });
});

describe("every figure in the spec", () => {
  const days = (r: { travelHours: number }) => r.travelHours / 24;
  it.each([
    [S.coruscant, S.alderaan, [0.51, 0.8, 1.35, 2.44], 4, 80],
    [S.coruscant, S.tatooine, [1.88, 3.42, 6.47, 12.56], 5, 80],
    [S.scarif, S.yavin, [3.67, 5.18, 8.02, 13.65], 28, 68],
    [S.kal, S.bonadan, [3.61, 6.71, 12.76, 23.02], 12, 51],
  ])("%s to %s, by class", (a, b, times, jumps, quiet) => {
    [0.5, 1, 2, 4].forEach((c, i) => expect(days(go(a, b, c))).toBeCloseTo(times[i], 1));
    expect(go(a, b).jumps).toBe(jumps);
    expect(Math.round(forecast(checksFor(go(a, b))).quiet * 100)).toBe(quiet);
  });
  it("stops", () => {
    const r = go(S.naboo, "corellia", 2, { via: [{ id: S.tatooine, stayHours: 24 }, { id: "nal-hutta", stayHours: 48 }] });
    expect(days(r)).toBeCloseTo(11.56, 1);
    expect(r.fullRests).toBe(11);
  });
  it("closures and locks", () => {
    expect(days(go(S.coruscant, S.tatooine, 1, { laneOverrides: { "corellian-run": "closed" } }))).toBeCloseTo(5.16, 1);
    expect(days(go(S.coruscant, "exegol", 1, { unlocked: ["exegol"] }))).toBeCloseTo(6.45, 1);
  });
});

describe("mishaps and known routes", () => {
  it("slow drift doubles a stretch and a lucky slip halves it", () => {
    const [s] = stretchesOf(go(S.kal, S.bonadan));
    expect(mishapOutcome(nav, s, "double-stretch", 0).extraHours).toBeCloseTo(s.hours, 5);
    expect(mishapOutcome(nav, s, "halve-stretch", 0).extraHours).toBeCloseTo(-s.hours / 2, 5);
  });
  it("lost comes out near the route, never at a locked system", () => {
    for (const s of stretchesOf(go(S.scarif, S.yavin)))
      for (const c of [0, 0.3, 0.6, 0.99]) {
        const { at } = mishapOutcome(nav, s, "random-system", c);
        expect(nav.systemsWithin(interruptedAt(s, c), 2)).toContain(at);
        expect(nav.systems.get(at!)!.locked).toBeFalsy();
      }
  });
  it("overshoot carries on along the lane", () => {
    const leg = nav.route({ from: S.kal, to: "sullust", ship: { hyperdriveClass: 1 } }).legs.at(-1)!;
    const next = nav.beyond(leg)!;
    expect(leg.laneId).toBe("rimma-trade-route");
    expect(nav.lanesAt(next)).toContain("rimma-trade-route");
    expect(leg.through).not.toContain(next);
  });
  it("knows a route in either direction", () => {
    const r = go(S.kal, S.bonadan);
    const back = { legs: [...r.legs].reverse().map((l) => ({ ...l, from: l.to, to: l.from })) };
    expect(routeKey(back)).toBe(routeKey(r));
    expect(routeKey(go(S.kal, S.bonadan, 2))).not.toBe(routeKey(r));
  });
});
