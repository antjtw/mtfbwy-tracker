import { describe, expect, it } from "vitest";
import { FOCUS_LOCK, isTriggerMove } from "./actionLock";

describe("action lock", () => {
  it("leaves trigger moves open while the GM holds the Focus", () => {
    expect(isTriggerMove("As a Trigger move, once per Short Rest, an ally adds +2 to their Evasion.")).toBe(true);
    expect(isTriggerMove("As a manoeuvre, mark 1 Willpower to clear 1 hit point slot from an ally.")).toBe(false);
    expect(isTriggerMove("Mark off a Willpower to enter Fury")).toBe(false);
  });
  it("says why in words a player can act on", () => {
    expect(FOCUS_LOCK).toMatch(/GM has the Focus/);
    expect(FOCUS_LOCK).toMatch(/trigger moves/);
  });
});
