import { describe, expect, it } from "vitest";
import index from "../../content/effects/effects.json";
import { enumerateAbilities, type IndexEntry } from "./effects";

const entries = index.entries as unknown as IndexEntry[];

describe("effects index", () => {
  it("has an entry for every ability in the rules data (run npm run effects:index after changing it)", () => {
    const have = new Set(entries.map((e) => e.key));
    expect(enumerateAbilities().filter((a) => !have.has(a.key)).map((a) => a.key)).toEqual([]);
  });
  it("has no entry for an ability that no longer exists", () => {
    const live = new Set(enumerateAbilities().map((a) => a.key));
    expect(entries.filter((e) => !live.has(e.key)).map((e) => e.key)).toEqual([]);
  });
  it("keeps keys unique", () => {
    expect(new Set(entries.map((e) => e.key)).size).toBe(entries.length);
  });
  it("gives a reviewed entry its effects, and a narrative one none", () => {
    expect(entries.filter((e) => e.review === "done" && e.effects.length === 0).map((e) => e.key)).toEqual([]);
    expect(entries.filter((e) => e.review === "narrative" && e.effects.length > 0).map((e) => e.key)).toEqual([]);
  });
  it("marks an ability temporary only with a state its effects use", () => {
    for (const e of entries.filter((x) => x.temporary)) expect(e.effects.every((f) => f.state === e.temporary), e.key).toBe(true);
  });
});
