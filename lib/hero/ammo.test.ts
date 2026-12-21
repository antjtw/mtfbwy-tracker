import { describe, expect, it } from "vitest";
import { isAmmoKey, isLuckyShot, reloadOf, shotsLeft } from "./ammo";
import { loadoutCard } from "./loadoutCard";
import { WEAPONS } from "./data/itemSource";

describe("ammunition", () => {
  it("reads shots from the Reload property", () => {
    expect(reloadOf(["Blaster", "Reload 6", "Powercell"])).toBe(6);
    expect(reloadOf(["Melee", "Cumbersome 1"])).toBe(0);
    expect(reloadOf(["Reload"])).toBe(0);
  });
  it("finds Reload on real catalogue weapons", () => {
    const w = WEAPONS.find((x) => x.properties.some((p) => /^Reload \d+/.test(p)))!;
    const card = loadoutCard({ id: w.id, name: w.name, kind: "", trait: "AGI", proficient: true, damage: "1d6" }, 1);
    expect(reloadOf(card.tags)).toBeGreaterThan(0);
  });
  it("marks nothing on a Lucky shot and counts what is left", () => {
    expect(isLuckyShot(12, 3)).toBe(true);
    expect(isLuckyShot(3, 12)).toBe(true);
    expect(isLuckyShot(11, 11)).toBe(false);
    expect(shotsLeft(6, 2)).toBe(4);
    expect(shotsLeft(2, 5)).toBe(0);
    expect(isAmmoKey("ammo:blaster-pistol")).toBe(true);
    expect(isAmmoKey("ammo:")).toBe(false);
  });
});
