import { describe, expect, it } from "vitest";
import { ruleConditions } from "./conditions";

describe("conditions from the rules", () => {
  it("reads each condition with its wording", () => {
    const list = ruleConditions();
    expect(list.length).toBeGreaterThanOrEqual(8);
    expect(list.map((c) => c.name)).toEqual(expect.arrayContaining(["Dying", "Frightened", "Hidden", "Ignited"]));
    expect(list.find((c) => c.id === "dying")?.html).toContain("hit point slots");
    expect(new Set(list.map((c) => c.id)).size).toBe(list.length);
  });
});
