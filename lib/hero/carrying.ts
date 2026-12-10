import type { CareerGear } from "./equipment";
import type { InventoryItem, Weapon } from "./types";

/*
 * Inventory slots (rules: Inventory slots). Everyone has 4; the pack's storage item adds more. An item takes one slot, a stack of
 * the same thing is one slot, power cells, ammunition and casting components take none. Weapons in the primary and secondary
 * loadout slots still count; armour does not. Going over costs 1 Willpower a slot, which the table rules on: the sheet only warns.
 */
export const BASE_CAPACITY = 4;

/** Species that add or remove slots, by species id (none do yet) */
export const SPECIES_CAPACITY: Record<string, number> = {};

/** Careers that add slots as a feature, by career id: label and slots */
export const CAREER_CAPACITY: Record<string, { label: string; slots: number }> = {
  smuggler: { label: "Hidden compartments", slots: 3 },
};

const FREE_ITEM = /\b(power ?cells?|ammunition|ammo|casting components?)\b/i;
export const takesNoSlot = (name: string) => FREE_ITEM.test(name);

export interface CarryRow {
  label: string;
  slots: number;
  /** Why it counts for nothing, or where it comes from */
  note?: string;
}

export interface Carrying {
  capacity: number;
  capacityRows: CarryRow[];
  used: number;
  rows: CarryRow[];
  /** Slots beyond capacity; 0 when within it */
  over: number;
}

export function carrying(speciesId: string, careerId: string, gear: CareerGear, inventory: readonly InventoryItem[], loadout: readonly Weapon[]): Carrying {
  const capacityRows: CarryRow[] = [{ label: "Belts and pockets", slots: BASE_CAPACITY }];
  if (gear.pack) capacityRows.push({ label: gear.pack.storage.name, slots: gear.pack.storage.capacity, note: gear.pack.name });
  const career = CAREER_CAPACITY[careerId];
  if (career) capacityRows.push({ label: career.label, slots: career.slots, note: "Career feature" });
  const species = SPECIES_CAPACITY[speciesId];
  if (species) capacityRows.push({ label: "Species", slots: species });

  const rows: CarryRow[] = [];
  for (const w of loadout.slice(1)) if (w.name.trim()) rows.push({ label: w.name, slots: 1, note: "Loadout" });
  if (gear.tool) rows.push({ label: gear.tool.name, slots: 1, note: "Career tool" });
  for (const i of gear.pack?.items ?? []) rows.push({ label: i.name, slots: takesNoSlot(i.name) ? 0 : 1, note: takesNoSlot(i.name) ? "No slot" : gear.pack!.name });
  for (const i of inventory) rows.push({ label: i.name, slots: takesNoSlot(i.name) ? 0 : 1, note: takesNoSlot(i.name) ? "No slot" : undefined });

  const capacity = capacityRows.reduce((n, r) => n + r.slots, 0);
  const used = rows.reduce((n, r) => n + r.slots, 0);
  return { capacity, capacityRows, used, rows, over: Math.max(0, used - capacity) };
}
