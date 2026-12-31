import { ARMOUR, TOOLS, WEAPONS, tierLabel, type ArmourItem, type ToolItem, type WeaponItem } from "./data/itemSource";
import { weaponLevel, weaponLevelName } from "./weaponLevel";
import { weaponToLoadout } from "./equipment";
import { levelOnEntry, levelsWhenLeaving, type WeaponLevels } from "./weaponLevels";
import { isProficient } from "./proficiency";
import type { InventoryItem, Weapon } from "./types";

/*
 * What an inventory entry is and what can be done with it, read from the item catalogue rather than guessed from a name or a tag.
 * An entry only gets Equip or Un-equip when it matches a weapon or armour card (by the id saved with it, or by its exact name for
 * older entries). Anything else opens for details and can be removed, and nothing more.
 */

export type ItemCategory = "Weapon" | "Armour" | "Tool" | "Item" | "Starter pack";

export interface ItemEntry {
  key: string;
  /** Where it sits: in a weapon slot, worn, carried, or handed out by the career (read-only) */
  origin: "loadout" | "worn" | "inventory" | "career";
  name: string;
  /** How many the entry stands for; 1 when the sheet doesn't track a count */
  qty: number;
  note: string;
  category: ItemCategory;
  weapon?: WeaponItem;
  armour?: ArmourItem;
  tool?: ToolItem;
  /** The weapon slot (1 primary, 2 secondary) it occupies */
  slot?: number;
  /** The id of the inventory entry */
  invId?: string;
  /** Present only for gear that can be equipped */
  equipped?: boolean;
  /** Worn armour that comes with the career: it can't be taken off */
  fixed?: boolean;
  proficient?: boolean;
  /** The weapon's level (0 to 3): the Inventory tags it with that name */
  level?: number;
  /** Extra facts to show as tags, e.g. the storage a starter pack adds */
  extra?: string[];
  description?: string;
}

const plain = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim();

export const findWeapon = (name: string, itemId?: string): WeaponItem | undefined => (itemId ? WEAPONS.find((w) => w.id === itemId) : undefined) ?? WEAPONS.find((w) => plain(w.name) === plain(name));
export const findArmour = (name: string, itemId?: string): ArmourItem | undefined => (itemId ? ARMOUR.find((a) => a.id === itemId) : undefined) ?? ARMOUR.find((a) => plain(a.name) === plain(name));
export const findTool = (name: string, itemId?: string): ToolItem | undefined => (itemId ? TOOLS.find((t) => t.id === itemId) : undefined) ?? TOOLS.find((t) => plain(t.name) === plain(name));

const signed = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n)}`;

/** The one-line note an inventory entry carries for a catalogue weapon or armour */
export const weaponNote = (w: WeaponItem) => [`${w.damage} ${w.damageType}`, w.trait, w.distance, ...w.properties].join(", ");
export const armourNote = (a: ArmourItem) => `Armour ${a.protection}${a.evasion ? `, Evasion ${signed(a.evasion)}` : ""}`;

export interface EntrySources {
  /** The three weapon slots: unarmed, primary, secondary */
  loadout: readonly Weapon[];
  /** The armour worn, with whether the career fixed it */
  armour: { id: string; fixed: boolean } | null;
  /** The shield carried as well as armour */
  shield?: { id: string } | null;
  inventory: readonly InventoryItem[];
  weaponProficiencies: readonly string[];
  /** The Hero's saved level for each list weapon, so a carried weapon shows the level it will have */
  weaponLevels?: WeaponLevels;
}

/** Everything the Hero has on them, in the order a person reads it: weapons in hand, armour worn, then what's carried */
export function carriedEntries({ loadout, armour, shield, inventory, weaponProficiencies, weaponLevels = {} }: EntrySources): ItemEntry[] {
  const out: ItemEntry[] = [];
  loadout.forEach((w, slot) => {
    if (slot === 0 || !w.name.trim()) return;
    const card = findWeapon(w.name, w.id);
    out.push({ key: `slot-${slot}`, origin: "loadout", name: w.name, qty: 1, note: w.kind, category: "Weapon", weapon: card, slot, equipped: true, proficient: w.proficient, level: weaponLevel(w), description: card?.description });
  });
  if (armour) {
    const a = findArmour("", armour.id);
    if (a) out.push({ key: "worn-armour", origin: "worn", name: a.name, qty: 1, note: armourNote(a), category: "Armour", armour: a, equipped: true, fixed: armour.fixed, description: a.description });
  }
  if (shield) {
    const a = findArmour("", shield.id);
    if (a) out.push({ key: "worn-shield", origin: "worn", name: a.name, qty: 1, note: armourNote(a), category: "Armour", armour: a, equipped: true, fixed: false, description: a.description });
  }
  for (const it of inventory) {
    const w = findWeapon(it.name, it.itemId);
    const a = w ? undefined : findArmour(it.name, it.itemId);
    const t = w || a ? undefined : findTool(it.name, it.itemId);
    out.push({
      key: it.id,
      origin: "inventory",
      invId: it.id,
      name: it.name,
      qty: Math.max(1, it.qty || 1),
      note: it.note,
      category: w ? "Weapon" : a ? "Armour" : t ? "Tool" : "Item",
      weapon: w,
      armour: a,
      tool: t,
      ...(w || a ? { equipped: false } : {}),
      ...(w ? { proficient: isProficient(w, weaponProficiencies), level: levelOnEntry(weaponLevels, w.id, weaponProficiencies) } : {}),
      description: w?.description ?? a?.description ?? t?.description,
    });
  }
  return out;
}

/** What the sheet shows as tags, in this order: category, equip status, proficiency, then the item's own facts */
export function entryTags(e: ItemEntry): string[] {
  const tags: string[] = [e.category];
  if (e.equipped !== undefined) tags.push(e.equipped ? "Equipped" : "Not equipped");
  const levelName = e.level !== undefined ? weaponLevelName(e.level) : e.proficient ? "Proficient" : null;
  if (levelName) tags.push(levelName);
  if (e.weapon) {
    const w = e.weapon;
    tags.push(tierLabel(w.tier), `${w.damage} ${w.damageType}`, w.distance, w.trait, w.burden, ...w.properties);
  }
  if (e.armour) {
    const a = e.armour;
    tags.push(tierLabel(a.tier), `Armour ${a.protection}`);
    if (a.evasion) tags.push(`Evasion ${signed(a.evasion)}`);
    if (a.effectiveAgainst.length) tags.push(`Protects against ${a.effectiveAgainst.join(", ")}`);
    if (a.shield) tags.push("Shield");
  }
  tags.push(...(e.extra ?? []));
  if (e.qty > 1) tags.push(`Quantity ${e.qty}`);
  return tags;
}

/** The catalogue's wording where there is one, else what the player wrote against it */
export const entryDescription = (e: ItemEntry): string => e.description || (e.origin === "inventory" || e.origin === "career" ? e.note : "");

export type Change<T> = ({ ok: true } & T) | { ok: false; reason: string };

const blank = (slot: number): Weapon => ({ id: `slot${slot}`, name: "", kind: "", trait: "STR", proficient: true, damage: "" });
const newId = () => `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Moves a carried weapon into the first free weapon slot */
export function equipWeapon(e: ItemEntry, loadout: readonly Weapon[], inventory: readonly InventoryItem[], weaponProficiencies: readonly string[], levels: WeaponLevels = {}): Change<{ loadout: Weapon[]; inventory: InventoryItem[]; weaponLevels: WeaponLevels }> {
  if (!e.weapon || e.origin !== "inventory" || !e.invId) return { ok: false, reason: "This can't be equipped." };
  const slot = [1, 2].find((i) => !loadout[i]?.name.trim());
  if (!slot) return { ok: false, reason: "Both weapon slots are full. Un-equip one first." };
  const next = Array.from({ length: 3 }, (_, i) => loadout[i] ?? blank(i)).map((w, i) => (i === slot ? weaponToLoadout(e.weapon!, weaponProficiencies, levelOnEntry(levels, e.weapon!.id, weaponProficiencies)) : w));
  // A stack gives up one weapon; the rest stay carried
  const rest = e.qty > 1 ? inventory.map((x) => (x.id === e.invId ? { ...x, qty: x.qty - 1 } : x)) : inventory.filter((x) => x.id !== e.invId);
  return { ok: true, loadout: next, inventory: rest, weaponLevels: levels };
}

/** Puts an equipped catalogue weapon back among the things carried */
export function unequipWeapon(e: ItemEntry, loadout: readonly Weapon[], inventory: readonly InventoryItem[], levels: WeaponLevels = {}): Change<{ loadout: Weapon[]; inventory: InventoryItem[]; weaponLevels: WeaponLevels }> {
  if (e.origin !== "loadout" || !e.slot || !e.weapon) return { ok: false, reason: "This weapon isn't from the item list, so it can't be put away. Edit it by hand, or remove it." };
  const next = Array.from({ length: 3 }, (_, i) => loadout[i] ?? blank(i)).map((w, i) => (i === e.slot ? blank(i) : w));
  const same = inventory.find((x) => x.itemId === e.weapon!.id);
  const back = same ? inventory.map((x) => (x === same ? { ...x, qty: x.qty + 1 } : x)) : [...inventory, { id: newId(), qty: 1, name: e.weapon.name, note: weaponNote(e.weapon), itemId: e.weapon.id }];
  return { ok: true, loadout: next, inventory: back, weaponLevels: levelsWhenLeaving(levels, [loadout[e.slot]]) };
}

/**
 * Puts a carried weapon into a chosen slot (1 primary, 2 secondary), or empties the slot (item null), in one change: whatever was
 * there goes back among the things carried and the new one leaves the pack, so nothing is lost or copied. A weapon the player wrote
 * has nothing to return it to, so a slot holding one is left alone and the player is told why.
 */
export function swapWeapon(slot: 1 | 2, item: ItemEntry | null, loadout: readonly Weapon[], inventory: readonly InventoryItem[], weaponProficiencies: readonly string[], levels: WeaponLevels = {}): Change<{ loadout: Weapon[]; inventory: InventoryItem[]; weaponLevels: WeaponLevels }> {
  const now = loadout[slot];
  const oldCard = now?.name.trim() ? findWeapon(now.name, now.id) : undefined;
  if (now?.name.trim() && !oldCard) return { ok: false, reason: "This weapon isn't from the item list, so it can't be put away. Edit it by hand, or remove it." };
  if (item && (!item.weapon || item.origin !== "inventory" || !item.invId)) return { ok: false, reason: "This can't be equipped." };
  // The weapon leaving the slot keeps its level, so it comes back with it
  const saved = levelsWhenLeaving(levels, [now]);
  let inv = [...inventory];
  if (item) inv = item.qty > 1 ? inv.map((x) => (x.id === item.invId ? { ...x, qty: x.qty - 1 } : x)) : inv.filter((x) => x.id !== item.invId);
  if (oldCard && oldCard.id !== item?.weapon?.id) {
    const same = inv.find((x) => x.itemId === oldCard.id);
    inv = same ? inv.map((x) => (x === same ? { ...x, qty: x.qty + 1 } : x)) : [...inv, { id: newId(), qty: 1, name: oldCard.name, note: weaponNote(oldCard), itemId: oldCard.id }];
  } else if (oldCard && item?.weapon && oldCard.id === item.weapon.id) {
    // The same weapon again: nothing moves
    return { ok: true, loadout: Array.from({ length: 3 }, (_, i) => loadout[i] ?? blank(i)), inventory: [...inventory], weaponLevels: levels };
  }
  const next = Array.from({ length: 3 }, (_, i) => loadout[i] ?? blank(i)).map((w, i) => (i === slot ? (item ? weaponToLoadout(item.weapon!, weaponProficiencies, levelOnEntry(saved, item.weapon!.id, weaponProficiencies)) : blank(i)) : w));
  return { ok: true, loadout: next, inventory: inv, weaponLevels: saved };
}

/** Empties a weapon slot without keeping the weapon */
export function removeFromSlot(e: ItemEntry, loadout: readonly Weapon[], levels: WeaponLevels = {}): { loadout: Weapon[]; weaponLevels: WeaponLevels } {
  return {
    loadout: Array.from({ length: 3 }, (_, i) => loadout[i] ?? blank(i)).map((w, i) => (i === e.slot ? blank(i) : w)),
    weaponLevels: e.slot ? levelsWhenLeaving(levels, [loadout[e.slot]]) : levels,
  };
}

/**
 * Wearing carried armour or a shield: it leaves the pack, and whatever was worn in that place before goes into it. Armour and a shield are
 * worn together, so each has its own place. Career-fixed armour just stops counting. The result names only the place that changed.
 */
export function equipArmour(e: ItemEntry, worn: { id: string; fixed: boolean } | null, inventory: readonly InventoryItem[], wornShield: { id: string } | null = null): Change<{ armourId?: string; shieldId?: string; inventory: InventoryItem[] }> {
  if (!e.armour || e.origin !== "inventory" || !e.invId) return { ok: false, reason: "This can't be worn." };
  let rest = e.qty > 1 ? inventory.map((x) => (x.id === e.invId ? { ...x, qty: x.qty - 1 } : x)) : inventory.filter((x) => x.id !== e.invId);
  const isShield = !!e.armour.shield;
  const beforeId = isShield ? wornShield?.id : worn && !worn.fixed ? worn.id : undefined;
  const before = beforeId ? ARMOUR.find((a) => a.id === beforeId) : undefined;
  if (before) rest = [...rest, { id: newId(), qty: 1, name: before.name, note: armourNote(before), itemId: before.id }];
  return isShield ? { ok: true, shieldId: e.armour.id, inventory: rest } : { ok: true, armourId: e.armour.id, inventory: rest };
}

/** Taking chosen armour or a shield off: it goes into the pack. Career-fixed armour can't be taken off. */
export function unequipArmour(e: ItemEntry, inventory: readonly InventoryItem[]): Change<{ armourId?: string; shieldId?: string; inventory: InventoryItem[] }> {
  if (e.origin !== "worn" || !e.armour) return { ok: false, reason: "This can't be taken off." };
  if (e.fixed) return { ok: false, reason: "This comes with your career, so it can't be taken off." };
  const next = [...inventory, { id: newId(), qty: 1, name: e.armour.name, note: armourNote(e.armour), itemId: e.armour.id }];
  return e.armour.shield ? { ok: true, shieldId: "", inventory: next } : { ok: true, armourId: "", inventory: next };
}

/**
 * What the Inventory tab lists: everything the Hero carries that is not in the Loadout. Weapons in a slot and what is worn are left out, so a
 * second copy of an equipped weapon (an inventory entry of its own) stays. The caller keeps the full list to find an open item, so
 * the details of something just equipped can stay open after its row has gone.
 */
export const inventoryRows = (everything: readonly ItemEntry[]): ItemEntry[] => everything.filter((e) => e.origin !== "loadout" && e.origin !== "worn");
