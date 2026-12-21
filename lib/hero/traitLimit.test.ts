import { describe, expect, it } from "vitest";
import bundled from "./data/cards.json";
import { emptyHero } from "./engine";
import { buildSheet, traitLimit } from "./sheet";

const CARDS = bundled as unknown as Parameters<typeof buildSheet>[1];

describe("use limits tied to a trait modifier", () => {
  it("reads the trait from the wording", () => {
    expect(traitLimit("you may do this a number of times per short rest equal to your Intelligence (INT) modifier (minimum once)")).toBe("INT");
    expect(traitLimit("Uses per rest equal your INT modifier")).toBe("INT");
    expect(traitLimit("Once per short rest, do a thing")).toBeNull();
  });
  it("gives Patch Up as many uses as the Hero's INT modifier, at least one", () => {
    const h = emptyHero();
    h.species = { id: "human" };
    h.origin = { id: "addict" };
    h.path = { id: "vanguard", archetypeId: "lifeline" };
    h.career = { id: "crime-lord" };
    h.traitArray = { STR: 0, AGI: 0, RES: 0, FOR: 0, INT: 2, PRE: -1 };
    const patch = buildSheet(h, CARDS).abilities.find((a) => a.name === "Patch Up");
    expect(patch?.per).toBe("short");
    expect(patch?.uses).toBeGreaterThanOrEqual(2);
    h.traitArray = { STR: 2, AGI: 0, RES: 0, FOR: 0, INT: -1, PRE: 0 };
    expect(buildSheet(h, CARDS).abilities.find((a) => a.name === "Patch Up")?.uses).toBe(1);
  });
});

import { refreshOf } from "./sheet";
describe("per rest", () => {
  it("treats 'per rest' as coming back on a short rest", () => {
    expect(refreshOf("You can do this a number of times per rest equal to your INT modifier.")).toBe("short");
    expect(refreshOf("Once per full rest")).toBe("full");
    expect(refreshOf("no limit")).toBeUndefined();
  });
});
