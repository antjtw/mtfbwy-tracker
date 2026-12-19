import { describe, expect, it } from "vitest";
import { blankEnvironment, cleanSheet, encounterBudget, slotsMarked, suggest } from "./adversaries";

describe("suggested numbers", () => {
  it("sets Difficulty to 12 plus the tier proficiency", () => {
    expect([0, 1, 2, 3].map((t) => suggest("standard", t).difficulty)).toEqual([14, 16, 18, 20]);
  });
  it("derives thresholds by doubling, with the type's adjustment", () => {
    expect(suggest("standard", 2)).toMatchObject({ major: 9, severe: 18, massive: 36, attack: 6, hp: 7 });
    expect(suggest("enforcer", 1)).toMatchObject({ major: 9, hp: 10, triggerPool: 4 });
    expect(suggest("minion", 0)).toMatchObject({ major: 3, hp: 1, triggerPool: 0 });
    expect(suggest("minion", 3).hp).toBe(1);
  });
});

describe("damage and slots", () => {
  it("marks at least one slot, then two, three and four", () => {
    const s = { major: 7, severe: 14, massive: 28 };
    expect([1, 6, 7, 13, 14, 27, 28].map((d) => slotsMarked(d, s))).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });
});

describe("encounter budget", () => {
  it("starts at 3 per Hero plus 2", () => {
    expect(encounterBudget(4, [{ type: "enforcer", count: 1 }]).budget).toBe(14);
  });
  it("costs a Minion group once, however many bodies, up to the party size", () => {
    expect(encounterBudget(4, [{ type: "minion", count: 4 }, { type: "nemesis", count: 1 }]).spent).toBe(6);
    expect(encounterBudget(4, [{ type: "minion", count: 5 }, { type: "nemesis", count: 1 }]).spent).toBe(7);
  });
  it("adjusts for the rules' modifiers", () => {
    const b = encounterBudget(3, [{ type: "nemesis", count: 2 }], { quicker: true, longer: true });
    expect(b.budget).toBe(3 * 3 + 2 - 1 - 2 + 2);
    const light = encounterBudget(3, [{ type: "standard", count: 2 }]);
    expect(light.adjustments.map((a) => a.value)).toEqual([1]);
  });
  it("advises and never blocks", () => {
    expect(encounterBudget(2, [{ type: "nemesis", count: 3 }]).state).toBe("over");
    expect(encounterBudget(4, [{ type: "standard", count: 1 }]).state).toBe("under");
    expect(encounterBudget(2, []).state).toBe("under");
  });
});

describe("cleaning a sheet", () => {
  it("fills missing numbers from the type and tier, and ignores junk", () => {
    const s = cleanSheet("adversary", { type: "skirmisher", tier: 2, weapons: [{ name: "Vibroblade", attack: 6, damage: "2d8+3", damageType: "phy", range: "Close", properties: "Reliable +1", itemId: "vibroblade" }, { nope: 1 }], features: [{ name: "Lunge", category: "Nonsense" }] });
    expect(s).toMatchObject({ difficulty: 18, major: 9, hp: 7 });
    expect(s.weapons).toEqual([{ name: "Vibroblade", attack: 6, damage: "2d8+3", damageType: "PHY", range: "Close", properties: "Reliable +1", itemId: "vibroblade" }]);
    expect(s.features[0].category).toBe("Passive");
  });
  it("gives an environment no stats", () => {
    expect(cleanSheet("environment", { type: "nemesis", difficulty: 20, hp: 9, features: [{ name: "Collapsing roof", category: "Trigger move", text: "Falls." }] })).toMatchObject({ type: "", difficulty: 0, hp: 0, weapons: [] });
    expect(blankEnvironment().hp).toBe(0);
  });
  it("keeps tools as a list, and turns an old line of text into one entry", () => {
    expect(cleanSheet("adversary", { tools: [{ name: "Slicer’s tools", effect: "Difficulty 20 to undo its work", itemId: "slicers-tools" }, { nope: 1 }] }).tools).toEqual([{ name: "Slicer’s tools", effect: "Difficulty 20 to undo its work", itemId: "slicers-tools" }]);
    expect(cleanSheet("adversary", { tools: "Slicer kit" }).tools).toEqual([{ name: "Slicer kit", effect: "", itemId: "" }]);
  });
});
