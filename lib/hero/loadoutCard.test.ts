import { describe, expect, it } from "vitest";
import { loadoutCard } from "./loadoutCard";
import type { Weapon } from "./types";

const w = (over: Partial<Weapon>): Weapon => ({ id: "x", name: "", kind: "", trait: "STR", proficient: true, damage: "", ...over });

describe("loadout card", () => {
  it("reads the unarmed slot as Natural weapons, with just the four tags and no description", () => {
    const c = loadoutCard(w({ id: "slot0", name: "Unarmed", kind: "Close, PHY", damage: "1" }), 0);
    expect(c).toMatchObject({ slot: "Unarmed attack", name: "Natural weapons", tags: ["STR", "Close", "1", "PHY"] });
    expect(c.description).toBeUndefined();
  });

  it("gives a catalogue weapon its type line, range, trait, burden, distance, damage and properties in order", () => {
    const c = loadoutCard(w({ id: "beskar-spear", name: "Beskar Spear", trait: "STR", damage: "1d10+4" }), 1);
    expect(c.slot).toBe("Primary weapon");
    expect(c.tags).toEqual(["Standard Physical Weapon", "Melee", "STR", "Two-handed", "Near", "1d10+4", "PHY", "Cumbersome 1", "Double"]);
    expect(c.description).toMatch(/beskar-forged spear/i);
  });

  it("gives a ranged weapon ten tags the way the design does", () => {
    const c = loadoutCard(w({ id: "dc-15le-blaster-rifle", name: "DC-15LE Blaster Rifle", trait: "AGI", damage: "1d10+6" }), 2);
    expect(c.tags).toEqual(["Advanced Blaster", "Ranged", "AGI", "Two-handed", "Far", "1d10+6", "NRG", "Reload 12", "Powercell", "Reliable +1"]);
  });

  it("keeps a weapon the player named, with its own damage", () => {
    const c = loadoutCard(w({ id: "riot-baton", name: "Riot Baton", damage: "1d6" }), 2);
    expect(c.name).toBe("Riot Baton");
    expect(c.tags.slice(0, 3)).toEqual(["Standard Physical Weapon", "Melee", "STR"]);
  });

  it("splits a hand-written weapon's range, type and properties, and reports an empty slot", () => {
    const own = loadoutCard(w({ id: "mine", name: "Stun baton", trait: "AGI", kind: "Close, ION", damage: "1d4", note: "Reload 6, Powercell" }), 1);
    expect(own.tags).toEqual(["AGI", "Close", "1d4", "ION", "Reload 6", "Powercell"]);
    expect(loadoutCard(w({ id: "slot2" }), 2)).toMatchObject({ empty: true, tags: [], name: "" });
  });
});

import { isProficient } from "./proficiency";
import { weaponById } from "./data/itemSource";

describe("proficiency picks written by kind", () => {
  it("reads vibroweapons and energy bows as the items that carry those names", () => {
    const dagger = weaponById("improved-vibrodagger")!;
    const axe = weaponById("improved-vibrobattle-ax")!;
    const bow = weaponById("advanced-energy-bow")!;
    const torch = weaponById("welding-torch")!;
    expect(isProficient(dagger, ["Vibroweapons"])).toBe(true);
    expect(isProficient(axe, ["vibroweapons"])).toBe(true);
    expect(isProficient(torch, ["Vibroweapons"])).toBe(false);
    expect(isProficient(bow, ["Energy bows"])).toBe(true);
    expect(isProficient(dagger, ["Energy bows"])).toBe(false);
  });
});
