import { describe, expect, it } from "vitest";
import { WEAPONS } from "./data/itemSource";
import { furyApplies, furyRiders } from "./furyDamage";
import type { Weapon } from "./types";

const w = (id: string, kind = ""): Weapon => ({ id, name: id, kind, trait: "STR", proficient: true, damage: "1d6" });

describe("Fury damage eligibility", () => {
  it("applies to standard and advanced physical weapons only", () => {
    const phys = WEAPONS.find((x) => x.type === "Standard Physical Weapon")!;
    const blaster = WEAPONS.find((x) => x.type === "Standard Blaster")!;
    const sling = WEAPONS.find((x) => /Slugthrower/.test(x.type))!;
    const kyber = WEAPONS.find((x) => /Kyber/.test(x.type))!;
    expect(furyApplies(w(phys.id), 1)).toBe(true);
    expect(furyApplies(w(blaster.id), 1)).toBe(false);
    expect(furyApplies(w(sling.id), 1)).toBe(false);
    expect(furyApplies(w(kyber.id), 1)).toBe(false);
  });
  it("applies to unarmed and to own weapons typed as physical", () => {
    expect(furyApplies(w("slot0"), 0)).toBe(true);
    expect(furyApplies(w("slot1", "Close, PHY"), 1)).toBe(true);
    expect(furyApplies(w("slot1", "Near, NRG"), 1)).toBe(false);
  });
  it("lists the riders the Hero holds", () => {
    expect(furyRiders(["Terror tactics"], 3)).toHaveLength(1);
    expect(furyRiders(["Blood offering"], 3)[0]).toContain("3 Fury damage");
    expect(furyRiders([], 3)).toEqual([]);
  });
});

import { addDice, isMelee } from "./furyDamage";
describe("damage dice and melee", () => {
  it("adds dice without changing the input", () => {
    const base = { d8: 1 };
    expect(addDice(base, "1d6")).toEqual({ d8: 1, d6: 1 });
    expect(addDice({ d6: 1 }, "2d6")).toEqual({ d6: 3 });
    expect(addDice(base, "bogus")).toBe(base);
    expect(base).toEqual({ d8: 1 });
  });
  it("tells melee from ranged", () => {
    expect(isMelee(w("slot0"), 0)).toBe(true);
    expect(isMelee(w("slot1", "Near, NRG"), 1)).toBe(false);
    expect(isMelee(w("slot1", "Close, PHY"), 1)).toBe(true);
  });
});
