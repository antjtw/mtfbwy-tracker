import { describe, expect, it } from "vitest";
import { armourPatch } from "./applyEquipment";
import { choiceKey, emptyHero, pathKey } from "./engine";
import { armourSlots, chosenGear, equippedArmour, equippedShield, sanitizeEquipment } from "./equipment";
import { carriedEntries, equipArmour, swapWeapon, unequipArmour } from "./inventoryItems";
import { buildSheet } from "./sheet";
import { characterFromHero } from "./toCharacter";
import type { InventoryItem } from "./types";

function marauder() {
  const h = emptyHero();
  h.species = { id: "wookiee" };
  h.origin = { id: "force-sensitive" };
  h.path = { id: "mystic", archetypeId: "cosmic" };
  h.career = { id: "labourer" };
  h.traitArray = { STR: 0, AGI: 1, RES: 1, FOR: 2, INT: 0, PRE: -1 };
  h.choices = { [choiceKey(pathKey("mystic"), "skills")]: ["Athletics", "Insight"] };
  h.identity.name = "Test Hero";
  return h;
}
const blank = (id: string, name: string, itemId: string): InventoryItem => ({ id, qty: 1, name, note: "", itemId });
const base = (over = {}) => ({ loadout: [], armour: null, shield: null, inventory: [] as InventoryItem[], weaponProficiencies: [], ...over });

describe("a shield worn as well as armour", () => {
  it("keeps armour and a shield apart, and adds their scores together", () => {
    const eq = { armourId: "combat-suit", shieldId: "shield" };
    const g = chosenGear(eq);
    expect(g.armour?.id).toBe("combat-suit");
    expect(g.shield?.id).toBe("shield");
    expect(armourSlots(eq)).toBe((g.armour?.protection ?? 0) + 1);
  });

  it("treats a shield saved as armour by an older Hero as their shield", () => {
    const old = { armourId: "shield" };
    expect(chosenGear(old)).toMatchObject({ armour: undefined, shield: { id: "shield" } });
    expect(armourSlots(old)).toBe(1);
    const h = { ...marauder(), equipment: old };
    expect(equippedArmour(h)?.shield).toBeUndefined();
    expect(equippedShield(h)?.id).toBe("shield");
    expect(buildSheet(h).shield?.id).toBe("shield");
  });

  it("a Hero with no shield loads as before", () => {
    const h = { ...marauder(), equipment: { armourId: "combat-suit" } };
    expect(buildSheet(h).shield).toBeNull();
    expect(buildSheet(h).armour?.id).toBe("combat-suit");
    expect(characterFromHero(h, "p", new Set(), 1).ar_max).toBe(armourSlots(h.equipment));
  });

  it("keeps shieldId when equipment is read back", () => {
    expect(sanitizeEquipment({ armourId: "combat-suit", shieldId: "shield" })).toEqual({ armourId: "combat-suit", shieldId: "shield" });
  });

  it("adding or removing a shield changes the slots without clearing what is marked", () => {
    const before = { armourId: "combat-suit" };
    const slots = armourSlots(before);
    const add = armourPatch(before, { ...before, shieldId: "shield" }, 1);
    expect(add).toEqual({ ar_max: slots + 1, ar_used: Math.min(1, slots + 1) });
    const gone = armourPatch({ ...before, shieldId: "shield" }, before, slots + 1);
    expect(gone?.ar_max).toBe(slots);
    expect(gone!.ar_used).toBeLessThanOrEqual(gone!.ar_max);
    expect(armourPatch(before, before, 1)).toBeUndefined();
  });

  it("a different armour starts with none marked", () => {
    expect(armourPatch({ armourId: "combat-suit" }, { armourId: "hooded-jedi-mantle" }, 2)?.ar_used).toBe(0);
  });

  it("wears a carried shield beside armour, putting any old shield back in the pack", () => {
    const inv = [blank("s", "Shield", "shield")];
    const ents = carriedEntries(base({ armour: { id: "combat-suit", fixed: false }, inventory: inv }));
    const sh = ents.find((e) => e.origin === "inventory")!;
    const r = equipArmour(sh, { id: "combat-suit", fixed: false }, inv, null);
    expect(r).toMatchObject({ ok: true, shieldId: "shield" });
    expect(r.ok && r.armourId).toBeUndefined();
    expect(r.ok && r.inventory).toEqual([]);
  });

  it("swapping a shield for another hands the first back once, with nothing copied", () => {
    const inv = [blank("t", "Shield", "shield")];
    const sh = carriedEntries(base({ inventory: inv })).find((e) => e.origin === "inventory")!;
    const r = equipArmour(sh, null, inv, { id: "shield" });
    expect(r.ok && r.inventory).toHaveLength(1);
    expect(r.ok && r.inventory[0]).toMatchObject({ itemId: "shield", qty: 1 });
  });

  it("takes each off separately into the pack", () => {
    const ents = carriedEntries(base({ armour: { id: "combat-suit", fixed: false }, shield: { id: "shield" } }));
    const worn = ents.filter((e) => e.origin === "worn");
    expect(worn.map((e) => e.key)).toEqual(["worn-armour", "worn-shield"]);
    const s = unequipArmour(worn[1], []);
    expect(s).toMatchObject({ ok: true, shieldId: "" });
    const a = unequipArmour(worn[0], []);
    expect(a).toMatchObject({ ok: true, armourId: "" });
    expect(a.ok && a.inventory.map((i) => i.itemId)).toEqual(["combat-suit"]);
  });
});

describe("changing a weapon from the loadout", () => {
  const unarmed = { id: "slot0", name: "Unarmed", kind: "Close, PHY", trait: "STR" as const, proficient: true, damage: "1" };
  const empty = (i: number) => ({ id: `slot${i}`, name: "", kind: "", trait: "STR" as const, proficient: true, damage: "" });
  it("swaps in one change: the old weapon goes back to the pack, the new one leaves it, nothing is copied", () => {
    const inv = [blank("a", "Lightsaber", "lightsaber"), blank("b", "Vibrodagger", "vibrodagger")];
    const first = swapWeapon(1, carriedEntries(base({ inventory: inv })).find((e) => e.invId === "a")!, [unarmed, empty(1), empty(2)], inv, []);
    expect(first.ok && first.loadout[1].id).toBe("lightsaber");
    expect(first.ok && first.inventory.map((i) => i.itemId)).toEqual(["vibrodagger"]);
    if (!first.ok) return;
    const back = swapWeapon(1, carriedEntries(base({ inventory: first.inventory })).find((e) => e.invId === "b")!, first.loadout, first.inventory, []);
    expect(back.ok && back.loadout[1].id).toBe("vibrodagger");
    expect(back.ok && back.inventory.map((i) => i.itemId)).toEqual(["lightsaber"]);
  });
  it("Nothing equipped puts the weapon back and empties the slot", () => {
    const lo = [unarmed, { ...empty(1), id: "lightsaber", name: "Lightsaber" }, empty(2)];
    const r = swapWeapon(1, null, lo, [], []);
    expect(r.ok && r.loadout[1].name).toBe("");
    expect(r.ok && r.inventory).toHaveLength(1);
  });
  it("won't swap out a weapon the player wrote, which has nothing to return it to", () => {
    const lo = [unarmed, { ...empty(1), id: "x", name: "My own blade" }, empty(2)];
    expect(swapWeapon(1, null, lo, [], [])).toMatchObject({ ok: false });
  });
});
