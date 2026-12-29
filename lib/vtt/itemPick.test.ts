import { describe, expect, it } from "vitest";
import items from "../../content/items/items.json";
import { toolChoices, toolFromCard, weaponFromCard, weaponGroups } from "./itemPick";

describe("picking a weapon from the item cards", () => {
  it("lists every non-empty group, lowest tier first", () => {
    const groups = weaponGroups();
    expect(groups.map((g) => g.label)).toEqual(["Blasters", "Slugthrowers", "Physical weapons", "Kyber weapons"]);
    expect(groups.flatMap((g) => g.weapons)).toHaveLength(items.weapons.length);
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

describe("picking a tool from the item cards", () => {
  it("lists the tool cards by name and builds an entry from one", () => {
    expect(toolChoices()).toHaveLength(13);
    expect(toolChoices()[0].label).toBe("Academic’s tools");
    expect(toolFromCard("slicers-tools")).toEqual({ name: "Slicer’s tools", effect: "", itemId: "slicers-tools" });
    expect(toolFromCard("nope")).toBeNull();
  });
});
