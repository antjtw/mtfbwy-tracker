import { describe, expect, it } from "vitest";
import { attackModifier, parseDamage, sanitizeCredits, sanitizeInventory, sanitizeLoadout } from "./playData";
import type { Trait } from "./types";

describe("weapon damage", () => {
  it("reads dice and a flat bonus", () => {
    expect(parseDamage("1d6+1")).toEqual({ dice: { d6: 1 }, flat: 1 });
    expect(parseDamage("2d6 + 1d4 - 1")).toEqual({ dice: { d6: 2, d4: 1 }, flat: -1 });
    expect(parseDamage("3")).toEqual({ dice: {}, flat: 3 });
  });
  it("turns down anything else", () => {
    for (const t of ["", "d6", "1d7", "banana", "-1d6", "1d6+", "30d6"]) expect(parseDamage(t)).toBeNull();
  });
});

describe("what the sheet keeps", () => {
  it("cleans weapons, dropping damage it can't read", () => {
    const l = sanitizeLoadout([{ id: "a", name: "Blaster", kind: "Standard, NRG", trait: "AGI", proficient: false, damage: "1d8" }, { name: "x", trait: "nope", damage: "lots" }]);
    expect(l?.[0]).toMatchObject({ name: "Blaster", trait: "AGI", proficient: false, damage: "1d8" });
    expect(l?.[1]).toMatchObject({ trait: "STR", proficient: true, damage: "" });
    expect(sanitizeLoadout([1, 2, 3, 4])).toBeNull();
  });
  it("cleans items and credits", () => {
    expect(sanitizeInventory([{ name: " Medpac ", qty: 0 }, { name: "" }])).toEqual([{ id: "i0", name: "Medpac", qty: 1, note: "" }]);
    expect(sanitizeCredits(-5)).toBe(0);
    expect(sanitizeCredits("12")).toBeNull();
  });
  it("works out the attack modifier", () => {
    const traits = { STR: 2, AGI: 0, RES: 0, FOR: 0, INT: 0, PRE: 0 } as Record<Trait, number>;
    expect(attackModifier({ id: "1", name: "", kind: "", trait: "STR", proficient: true, damage: "" }, traits, 2)).toBe(4);
    expect(attackModifier({ id: "1", name: "", kind: "", trait: "STR", proficient: false, damage: "" }, traits, 2)).toBe(2);
  });
});

describe("inventory item ids", () => {
  it("keeps a catalogue id and drops anything that isn't one", async () => {
    const { sanitizeInventory } = await import("./playData");
    const out = sanitizeInventory([{ id: "a", name: "Lightsaber", qty: 1, note: "", itemId: "lightsaber" }, { id: "b", name: "Thing", qty: 1, note: "", itemId: "<script>" }]);
    expect(out?.[0].itemId).toBe("lightsaber");
    expect(out?.[1].itemId).toBeUndefined();
  });
});
