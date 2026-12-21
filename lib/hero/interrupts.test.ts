import { describe, expect, it } from "vitest";
import { afterInterrupt, justRanOut, offers } from "./interrupts";

describe("watched interrupts", () => {
  it("notices the moment the last slot is marked, and only then", () => {
    expect(justRanOut({ used: 6, max: 7 }, { used: 7, max: 7 })).toBe(true);
    expect(justRanOut({ used: 7, max: 7 }, { used: 7, max: 7 })).toBe(false);
    expect(justRanOut({ used: 3, max: 7 }, { used: 4, max: 7 })).toBe(false);
    expect(justRanOut({ used: 0, max: 0 }, { used: 0, max: 0 })).toBe(false);
  });
  it("offers only what the Hero holds, on the right track, with uses left", () => {
    const held = [{ key: "a", name: "Two hearts " }, { key: "b", name: "Transcendent will" }];
    expect(offers("hp", held, {}).map((o) => o.name)).toEqual(["Two hearts"]);
    expect(offers("wp", held, {}).map((o) => o.name)).toEqual(["Transcendent will"]);
    expect(offers("hp", held, { "ability:a": 1 })).toEqual([]);
    expect(offers("hp", [], {})).toEqual([]);
  });
  it("leaves one slot clear", () => {
    expect(afterInterrupt(7, { leaves: 1 })).toBe(6);
  });
});
