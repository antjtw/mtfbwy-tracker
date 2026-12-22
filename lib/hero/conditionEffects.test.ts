import { describe, expect, it } from "vitest";
import { conditionDisadvantage, conditionReminders, focusWarning, penaltyFactor, speedFactor, timedSteps } from "./conditionEffects";

describe("condition effects", () => {
  it("Weakened and Dying put Disadvantage on action rolls", () => {
    expect(conditionDisadvantage(["weakened"])).toEqual(["Weakened"]);
    expect(conditionDisadvantage(["dying", "weakened"])).toEqual(["Weakened", "Dying"]);
    expect(conditionDisadvantage(["prone"])).toEqual([]);
  });
  it("Dying doubles the Willpower penalty", () => {
    expect(penaltyFactor(["dying"])).toBe(2);
    expect(penaltyFactor([])).toBe(1);
  });
  it("halves or stops Speed", () => {
    expect(speedFactor(["weakened"]).factor).toBe(0.5);
    expect(speedFactor(["weakened", "dying"]).factor).toBe(0.5);
    expect(speedFactor(["immobilised", "weakened"]).factor).toBe(0);
    expect(speedFactor([]).factor).toBe(1);
  });
  it("keeps situational effects as reminders", () => {
    expect(conditionReminders(["frightened"], "skill")[0].source).toBe("Frightened");
    expect(conditionReminders(["prone"], "attack")).toHaveLength(1);
    expect(conditionReminders(["prone"], "skill")).toHaveLength(0);
  });
  it("warns when you cannot take the Focus", () => {
    expect(focusWarning(["stunned"])).toMatch(/Stunned/);
    expect(focusWarning([])).toBeNull();
  });
});

import { conditionCountdown } from "./conditionEffects";
describe("timed conditions", () => {
  it("Weakened and Immobilised run on a Countdown (6)", () => {
    expect(conditionCountdown("weakened")).toBe(6);
    expect(conditionCountdown("immobilised")).toBe(6);
    expect(conditionCountdown("prone")).toBeNull();
  });
});

describe("timed conditions and their Countdowns", () => {
  const name = (id: string) => ({ weakened: "Weakened", immobilised: "Immobilised" })[id] ?? id;
  it("marks one once its Countdown is there", () => {
    expect(timedSteps(["weakened", "prone"], {}, ["Weakened"], name)).toEqual({ mark: ["weakened"], end: [], unmark: [] });
  });
  it("ends a marked one when its own Countdown has gone, and leaves an unmarked one", () => {
    expect(timedSteps(["weakened", "immobilised"], { "timed:weakened": 1 }, [], name)).toEqual({ mark: [], end: ["weakened"], unmark: [] });
  });
  it("forgets the mark on a condition that was taken off", () => {
    expect(timedSteps([], { "timed:weakened": 1 }, ["Weakened"], name).unmark).toEqual(["weakened"]);
  });
});
