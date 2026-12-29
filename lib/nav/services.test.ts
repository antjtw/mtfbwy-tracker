import { describe, expect, it } from "vitest";
import galaxy from "./galaxy.json";
import { Navigator } from "./engine";
import { defaultServiceAt, transitPlan, type ServiceLevel } from "./services";
import type { Galaxy } from "./types";

const g = galaxy as unknown as Galaxy;
const nav = new Navigator(g);
const id = (name: string) => g.systems.find((s) => s.name === name)!.id;

describe("public transport", () => {
  it("runs often from a core hub and rarely from a backwater", () => {
    expect(defaultServiceAt(nav, g, id("Coruscant"))).toBe("frequent");
    const wild = g.systems.find((s) => s.region === "Unknown Regions")!;
    expect(defaultServiceAt(nav, g, wild.id)).toBe("none");
  });
  it("adds the wait for each departure to the trip", () => {
    const r = transitPlan(nav, { from: id("Coruscant"), to: id("Tatooine") }, () => "regular");
    if (!("plan" in r)) throw new Error(r.reason);
    expect(r.plan.waits.length).toBe(r.plan.route.legs.length);
    expect(r.plan.waitHours).toBeCloseTo(r.plan.waits.length * 4, 5);
    expect(r.plan.totalHours).toBeCloseTo(r.plan.route.totalHours + r.plan.waitHours, 5);
  });
  it("says so when nothing leaves the start", () => {
    const r = transitPlan(nav, { from: id("Coruscant"), to: id("Tatooine") }, (s): ServiceLevel => (s === id("Coruscant") ? "none" : "regular"));
    expect("reason" in r && r.reason).toMatch(/No service leaves Coruscant/);
  });
});
