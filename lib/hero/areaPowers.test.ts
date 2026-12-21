import { describe, expect, it } from "vitest";
import { beatsAny, compareTargets, powerFor } from "./areaPowers";

describe("area powers", () => {
  it("finds a power by name", () => {
    expect(powerFor(" concussive wave ")?.cost).toBe(1);
    expect(powerFor("Fireball")).toBeUndefined();
  });
  it("compares one total with each target's Difficulty", () => {
    expect(compareTargets(19, [14, 18, 20])).toEqual([true, true, false]);
    expect(compareTargets(14, [14])).toEqual([true]);
    expect(beatsAny([false, false])).toBe(false);
    expect(beatsAny([false, true])).toBe(true);
  });
  it("lets a major critical beat everyone or no one", () => {
    expect(compareTargets(3, [14, 20], "major_critical_success")).toEqual([true, true]);
    expect(compareTargets(40, [14, 20], "major_critical_failure")).toEqual([false, false]);
  });
});
