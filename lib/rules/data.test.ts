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

import { coreOnly, RULES as CORE_RULES, type RuleSection } from "./data";
import rawRules from "../../content/rules/rules.json";

describe("the rules site is core rules only", () => {
  const ids = (nodes: readonly RuleSection[]): string[] => nodes.flatMap((n) => [n.id, ...ids(n.children)]);
  const raw = rawRules.sections as unknown as RuleSection[];

  it("leaves out sections that belong to an add-on book", () => {
    expect(ids(raw)).toContain("vanguard");
    expect(ids(CORE_RULES.sections)).not.toContain("vanguard");
  });

  it("keeps everything else, and keeps the parts", () => {
    expect(ids(CORE_RULES.sections).length).toBe(ids(raw).length - 1);
    expect(CORE_RULES.sections.map((s) => s.id)).toEqual(raw.map((s) => s.id));
  });

  it("keeps sections from the Playtest manual or the Core Rules, and sections with no footer", () => {
    const sec = (id: string, html: string): RuleSection => ({ id, title: id, level: 2, html, children: [] });
    const kept = coreOnly([sec("a", "Included in the Playtest manual"), sec("b", "Included in the Core Rules"), sec("c", "no footer"), sec("d", "Included in Beyond the Stormwall")]);
    expect(kept.map((s) => s.id)).toEqual(["a", "b", "c"]);
  });
});
