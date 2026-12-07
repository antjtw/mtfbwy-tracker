import { describe, expect, it } from "vitest";
import { RULES, flatIds, navOf, pathTo } from "./data";

describe("rules contents", () => {
  const nav = navOf(RULES.sections);

  it("has the five parts of the rulebook in order", () => {
    expect(nav.slice(0, 5).map((n) => n.title)).toEqual(["An introduction to MTFBWY", "Creating a Hero", "Creating a Starship", "Playing MTFBWY", "Running MTFBWY"]);
  });

  it("nests species under Choose a Species under Creating a Hero", () => {
    const species = pathTo(nav, "bith");
    expect(species?.length).toBe(3);
    expect(species?.[0]).toBe(nav[1].id);
    expect(pathTo(nav, "nonsense")).toBeNull();
  });

  it("gives every section a unique id and keeps content out of the navigation", () => {
    const ids = flatIds(nav);
    expect(new Set(ids).size).toBe(ids.length);
    expect(JSON.stringify(nav).length).toBeLessThan(40_000);
  });

  it("leaves out the legal toggle and anything unsafe", () => {
    const all = JSON.stringify(RULES.sections);
    expect(all).not.toMatch(/distributed privately/);
    expect(all).not.toMatch(/<script|onerror=|javascript:/i);
  });
});
