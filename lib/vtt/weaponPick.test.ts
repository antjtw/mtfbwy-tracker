import { describe, expect, it } from "vitest";
import { weaponFromCard, weaponGroups } from "./weaponPick";

describe("picking a weapon from the item cards", () => {
  it("lists every non-empty group, lowest tier first", () => {
    const groups = weaponGroups();
    expect(groups.map((g) => g.label)).toEqual(["Blasters", "Slugthrowers", "Physical weapons", "Kyber weapons"]);
    expect(groups.flatMap((g) => g.weapons)).toHaveLength(74);
  });
  it("copies the card's numbers and takes the attack from proficiency", () => {
    const w = weaponFromCard("773-firepuncher-sniper-rifle", 6)!;
    expect(w).toMatchObject({ name: "773 Firepuncher Sniper Rifle", attack: 6, damage: "1d12+6", damageType: "NRG", range: "Distant", properties: "Cumbersome 1, Reload 2, Powercell", itemId: "773-firepuncher-sniper-rifle" });
    expect(weaponFromCard("773-firepuncher-sniper-rifle", 6, false)?.attack).toBe(0);
  });
  it("returns null for a card that is not there", () => {
    expect(weaponFromCard("no-such-weapon", 4)).toBeNull();
  });
});
