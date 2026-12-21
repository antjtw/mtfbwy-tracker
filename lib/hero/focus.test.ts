import { describe, expect, it } from "vitest";
import { countdownKey, countdownLabel, countdownsOf, gmHoldsFocus, tickCountdowns } from "./focus";

describe("focus and countdowns", () => {
  it("makes keys and labels that round-trip", () => {
    expect(countdownKey("All in")).toBe("cd:all-in");
    expect(countdownLabel("cd:all-in")).toBe("All in");
  });
  it("ticks every countdown once per roll and reports the ones that end", () => {
    const used = { "cd:wrath": 1, "cd:assess": 4, "state:fury": 1, "ability:x": 2 };
    expect(countdownsOf(used).map((c) => c.key).sort()).toEqual(["cd:assess", "cd:wrath"]);
    const t = tickCountdowns(used);
    expect(t.next).toEqual({ "cd:wrath": 0, "cd:assess": 3 });
    expect(t.ended).toEqual(["cd:wrath"]);
  });
  it("knows who holds the Focus", () => {
    expect(gmHoldsFocus({})).toBe(false);
    expect(gmHoldsFocus({ "focus:gm": 1 })).toBe(true);
  });
});
