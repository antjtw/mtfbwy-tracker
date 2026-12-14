import { isStandard, weaponFamily, type WeaponItem } from "./data/itemSource";

/**
 * Whether a Hero is proficient with a catalogue weapon, from the weapon proficiencies written on the Path and gained at level-up
 * ("Standard blasters, standard physical weapons", "All kyber weapons, standard physical melee weapons", "All ichor weapons").
 * Each comma-separated clause names a kind of weapon; "all" takes every grade, "standard" only the Standard line. A weapon's own
 * name in a clause (typed at level-up) counts too.
 */
export function isProficient(weapon: WeaponItem, proficiencies: readonly string[]): boolean {
  const clauses = proficiencies.flatMap((p) => p.toLowerCase().split(/,|\band\b|;/)).map((c) => c.trim()).filter(Boolean);
  const family = weaponFamily(weapon);
  const name = weapon.name.toLowerCase();
  return clauses.some((c) => {
    if (c.includes(name)) return true;
    // "Vibroweapons" and "energy bows" name a kind of item by its own wording
    if (/\bvibro(weapons?|blades?)?\b/.test(c) && /\bvibro/.test(name)) return true;
    if (/\benergy bows?\b/.test(c) && /\benergy bow\b/.test(name)) return true;
    const matchesKind =
      (/\bblasters?\b/.test(c) && family === "blaster") ||
      (/\bkyber\b/.test(c) && family === "kyber") ||
      (/\bslugthrowers?\b/.test(c) && family === "slugthrower") ||
      (/\bichor\b/.test(c) && weapon.damageType === "ICH") ||
      (/\bphysical\b/.test(c) && family === "physical");
    if (!matchesKind) return false;
    if (/\bstandard\b/.test(c) && !isStandard(weapon)) return false;
    if (/\bmelee\b/.test(c) && weapon.range === "Ranged") return false;
    if (/\branged\b/.test(c) && weapon.range === "Melee") return false;
    return true;
  });
}
