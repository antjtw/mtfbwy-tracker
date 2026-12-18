import { isStandard, WEAPONS, weaponById, weaponFamily, type WeaponFamily, type WeaponItem } from "../hero/data/itemSource";
import type { Weapon } from "./adversaries";

const FAMILY_LABEL: Record<WeaponFamily, string> = { blaster: "Blasters", slugthrower: "Slugthrowers", physical: "Physical weapons", kyber: "Kyber weapons" };
const ORDER: WeaponFamily[] = ["blaster", "slugthrower", "physical", "kyber"];

/** A weapon card is "Mythical" or has a tier number; sort by tier, then name */
const tierRank = (w: WeaponItem) => (w.tier === "Mythical" ? 9 : w.tier);

export interface WeaponGroup {
  label: string;
  weapons: { id: string; label: string }[];
}

/** The existing weapon cards, grouped by kind for a picker, lowest tier first */
export function weaponGroups(): WeaponGroup[] {
  return ORDER.map((f) => ({
    label: FAMILY_LABEL[f],
    weapons: WEAPONS.filter((w) => weaponFamily(w) === f)
      .sort((a, b) => tierRank(a) - tierRank(b) || a.name.localeCompare(b.name, "en"))
      .map((w) => ({ id: w.id, label: `${w.name} (${w.tier === "Mythical" ? "Mythical" : `Tier ${w.tier}`}${isStandard(w) ? "" : ", advanced"}, ${w.damage} ${w.damageType})` })),
  })).filter((g) => g.weapons.length > 0);
}

/**
 * An adversary's weapon from an item card. The damage, type, distance and properties are the card's own, never retyped.
 * The attack bonus is the adversary's tier proficiency when it is proficient with the weapon (R-18), otherwise +0.
 */
export function weaponFromCard(id: string, tierProficiency: number, proficient = true): Weapon | null {
  const w = weaponById(id);
  if (!w) return null;
  return { name: w.name, attack: proficient ? tierProficiency : 0, damage: w.damage, damageType: w.damageType, range: w.distance, properties: w.properties.join(", "), itemId: w.id };
}
