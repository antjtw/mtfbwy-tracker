import { describe, expect, it } from "vitest";
import { carriedEntries, entryTags, equipArmour, equipWeapon, unequipArmour, unequipWeapon, removeFromSlot, inventoryRows, type ItemEntry } from "./inventoryItems";
import type { InventoryItem, Weapon } from "./types";

const blank = (i: number): Weapon => ({ id: `slot${i}`, name: "", kind: "", trait: "STR", proficient: true, damage: "" });
const unarmed: Weapon = { id: "slot0", name: "Unarmed", kind: "Close, PHY", trait: "STR", proficient: true, damage: "1" };
const base = (over: Partial<Parameters<typeof carriedEntries>[0]> = {}) => ({ loadout: [unarmed, blank(1), blank(2)], armour: null, inventory: [] as InventoryItem[], weaponProficiencies: ["All kyber weapons"], ...over });

describe("inventory entries", () => {
  it("shows worn armour with its Armour and Evasion tags, even at Armour 0", () => {
    const [mantle] = carriedEntries(base({ armour: { id: "hooded-jedi-mantle", fixed: false } }));
    expect(entryTags(mantle)).toEqual(expect.arrayContaining(["Armour", "Equipped", "Tier 2", "Armour 0", "Evasion +3"]));
    expect(mantle.description).toMatch(/Shrouded/);
  });

  it("orders tags: category, status, proficiency, then the item's own facts", () => {
    const [saber] = carriedEntries(base({ inventory: [{ id: "a", qty: 1, name: "Lightsaber", note: "" }] }));
    const tags = entryTags(saber);
    expect(tags.slice(0, 3)).toEqual(["Weapon", "Not equipped", "Proficient"]);
    expect(tags).toContain("1d6 NRG");
  });

  it("only calls a weapon Proficient when the rules say so", () => {
    const [v] = carriedEntries(base({ inventory: [{ id: "a", qty: 1, name: "Vibrodagger", note: "" }] }));
    expect(entryTags(v)).not.toContain("Proficient");
  });

  it("gives no Equip to things that aren't in the item catalogue, whatever they are called", () => {
    const [x] = carriedEntries(base({ inventory: [{ id: "a", qty: 1, name: "Stolen sword", note: "" }] }));
    expect(x.weapon).toBeUndefined();
    expect(x.equipped).toBeUndefined();
    expect(equipWeapon(x, [unarmed, blank(1), blank(2)], [], []).ok).toBe(false);
  });

  it("notes a stack's quantity as a tag, and omits a count of one", () => {
    const [one, many] = carriedEntries(base({ inventory: [{ id: "a", qty: 1, name: "Rope", note: "" }, { id: "b", qty: 3, name: "Rope", note: "" }] }));
    expect(entryTags(one).some((t) => t.startsWith("Quantity"))).toBe(false);
    expect(entryTags(many)).toContain("Quantity 3");
  });
});

describe("equipping", () => {
  const inv: InventoryItem[] = [{ id: "a", qty: 1, name: "Lightsaber", note: "", itemId: "lightsaber" }];
  it("moves a carried weapon into the first free slot and out of the pack", () => {
    const [e] = carriedEntries(base({ inventory: inv }));
    const r = equipWeapon(e, [unarmed, blank(1), blank(2)], inv, ["All kyber weapons"]);
    expect(r.ok && r.loadout[1].name).toBe("Lightsaber");
    expect(r.ok && r.loadout[1].proficient).toBe(true);
    expect(r.ok && r.inventory).toEqual([]);
  });
  it("says why when both slots are full", () => {
    const full = [unarmed, { ...blank(1), name: "A" }, { ...blank(2), name: "B" }];
    const [e] = carriedEntries(base({ loadout: full, inventory: inv })).filter((x) => x.origin === "inventory");
    const r = equipWeapon(e, full, inv, []);
    expect(r).toMatchObject({ ok: false });
  });
  it("puts an equipped weapon back in the pack, and a stack gets its count back", () => {
    const loadout = [unarmed, { ...blank(1), id: "lightsaber", name: "Lightsaber" }, blank(2)];
    const [e] = carriedEntries(base({ loadout }));
    const r = unequipWeapon(e, loadout, []);
    expect(r.ok && r.loadout[1].name).toBe("");
    expect(r.ok && r.inventory[0]).toMatchObject({ name: "Lightsaber", qty: 1, itemId: "lightsaber" });
    const again = unequipWeapon(e, loadout, [{ id: "z", qty: 2, name: "Lightsaber", note: "", itemId: "lightsaber" }]);
    expect(again.ok && again.inventory[0].qty).toBe(3);
  });
  it("won't put away a custom weapon, which has nothing to return it to", () => {
    const loadout = [unarmed, { ...blank(1), id: "x", name: "My own blade" }, blank(2)];
    const [e] = carriedEntries(base({ loadout }));
    expect(unequipWeapon(e, loadout, [])).toMatchObject({ ok: false });
    expect(removeFromSlot(e, loadout).loadout[1].name).toBe("");
  });
  it("swaps armour: the new one is worn, the old one goes into the pack, career armour just stops counting", () => {
    const ents = carriedEntries(base({ armour: { id: "combat-suit", fixed: false }, inventory: [{ id: "m", qty: 1, name: "Hooded Jedi Mantle", note: "" }] }));
    const mantle = ents.find((x) => x.origin === "inventory")!;
    const r = equipArmour(mantle, { id: "combat-suit", fixed: false }, [{ id: "m", qty: 1, name: "Hooded Jedi Mantle", note: "" }]);
    expect(r.ok && r.armourId).toBe("hooded-jedi-mantle");
    expect(r.ok && r.inventory.map((i) => i.name)).toEqual(["Combat Suit"]);
    const fixed = equipArmour(mantle, { id: "travellers-robes", fixed: true }, [{ id: "m", qty: 1, name: "Hooded Jedi Mantle", note: "" }]);
    expect(fixed.ok && fixed.inventory).toEqual([]);
  });
  it("won't take off armour the career fixes", () => {
    const [w] = carriedEntries(base({ armour: { id: "jedi-robes", fixed: true } })) as ItemEntry[];
    expect(unequipArmour(w, [])).toMatchObject({ ok: false });
  });
});

describe("what the Inventory lists", () => {
  const saber = (id: string): InventoryItem => ({ id, qty: 1, name: "Lightsaber", note: "", itemId: "lightsaber" });
  it("leaves out what is in the Loadout, worn armour and the shield", () => {
    const all = carriedEntries(base({ loadout: [unarmed, { ...blank(1), id: "lightsaber", name: "Lightsaber" }, blank(2)], armour: { id: "hooded-jedi-mantle", fixed: false }, inventory: [{ id: "t", qty: 1, name: "Glowrod", note: "" }] }));
    expect(all.map((e) => e.origin).sort()).toEqual(["inventory", "loadout", "worn"]);
    expect(inventoryRows(all).map((e) => e.name)).toEqual(["Glowrod"]);
  });
  it("keeps a second copy of an equipped weapon", () => {
    const all = carriedEntries(base({ loadout: [unarmed, { ...blank(1), id: "lightsaber", name: "Lightsaber" }, blank(2)], inventory: [saber("b")] }));
    expect(inventoryRows(all).map((e) => e.name)).toEqual(["Lightsaber"]);
    expect(inventoryRows(all)[0].origin).toBe("inventory");
  });
  it("keeps what the career hands out", () => {
    const career: ItemEntry = { key: "c-kit", origin: "career", name: "Medpac", qty: 1, note: "", category: "Item" };
    expect(inventoryRows([career]).map((e) => e.name)).toEqual(["Medpac"]);
  });
});
