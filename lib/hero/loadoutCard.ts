import { weaponById } from "./data/itemSource";
import { LOADOUT_SLOTS } from "./playData";
import type { Weapon } from "./types";

/**
 * What a loadout card shows for a weapon, as the design reads (Abilities, Moves): the slot label, the item name, an optional description
 * and the tags, in this order. A weapon from the item list gives its type line, range, trait, burden, distance, damage dice, damage type
 * and then its properties (the Beskar Spear reads Standard Physical Weapon, Melee, STR, Two-handed, Near, 1d10+4, PHY, Cumbersome 1,
 * Double). A weapon the player wrote has only what they entered: trait, range, damage, damage type, then each comma-separated property.
 */
export interface LoadoutCardData {
  slot: string;
  name: string;
  /** True when nothing is set in this slot */
  empty: boolean;
  description?: string;
  tags: string[];
}

const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

export function loadoutCard(w: Weapon, index: number): LoadoutCardData {
  const slot = LOADOUT_SLOTS[index] ?? "Weapon";
  const natural = index === 0 && (!w.name.trim() || w.name.trim().toLowerCase() === "unarmed");
  const name = natural ? "Natural weapons" : w.name.trim();
  const item = weaponById(w.id);
  const dice = w.damage.trim();
  if (item) {
    // The player's own name, damage and trait win; the rest of the card comes from the item
    const type = item.damageType;
    return {
      slot,
      name: name || item.name,
      empty: false,
      description: item.description || undefined,
      tags: [item.type, item.range, w.trait, item.burden, item.distance, ...(dice ? [dice] : []), ...(type ? [type] : []), ...item.properties],
    };
  }
  const [distance = "", type = "", ...rest] = split(w.kind);
  const empty = !name && !dice && !w.kind.trim();
  return {
    slot,
    name,
    empty,
    tags: empty ? [] : [w.trait, ...(distance ? [distance] : []), ...(dice ? [dice] : []), ...(type ? [type] : []), ...rest, ...split(w.note ?? "")],
  };
}
