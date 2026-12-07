import { describe, expect, it } from "vitest";
import { BASE_PACK, PACKS, enabledPacks, speciesAllowed } from "./packs";
import { SPECIES } from "./data";

describe("content packs", () => {
  it("lists the base rules first and every add-on book after it", () => {
    expect(PACKS[0]).toMatchObject({ name: "Core rules", base: true });
    expect(PACKS.slice(1).every((p) => !p.base)).toBe(true);
    expect(new Set(PACKS.map((p) => p.id)).size).toBe(PACKS.length);
  });

  it("always has the base rules on, and only the add-ons an account has been given", () => {
    expect([...enabledPacks({})]).toEqual([BASE_PACK]);
    const droids = PACKS.find((p) => p.name === "The Essential Guide to Droids")!;
    expect(enabledPacks({ [droids.id]: true }).has(droids.id)).toBe(true);
    expect(enabledPacks({ [droids.id]: false }).has(droids.id)).toBe(false);
    expect(enabledPacks({ [BASE_PACK]: false }).has(BASE_PACK)).toBe(true); // can't switch the base off
    expect(enabledPacks({ nonsense: true }).has("nonsense")).toBe(false);
  });

  it("allows core species by default and add-on species only with their pack", () => {
    const none = enabledPacks({});
    expect(speciesAllowed("human", none)).toBe(true);
    const clawdite = SPECIES.find((s) => s.name === "Clawdite")!;
    expect(speciesAllowed(clawdite.id, none)).toBe(false);
    const collection = PACKS.find((p) => p.name.startsWith("B. Clandis"))!;
    expect(speciesAllowed(clawdite.id, enabledPacks({ [collection.id]: true }))).toBe(true);
    expect(speciesAllowed("not-a-species", none)).toBe(false);
  });
});
