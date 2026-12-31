import { weaponById } from "./data/itemSource";
import { isProficient } from "./proficiency";
import { weaponLevel } from "./weaponLevel";
import type { Weapon } from "./types";

/*
 * A weapon's level belongs to the Hero's skill with that kind of weapon, not to one copy of it. The Hero's `play.weaponLevels` keeps a
 * level for each item-list weapon (by id). When a weapon leaves a slot its level is saved there; when one goes into a slot it takes the
 * higher of what was saved and what the Hero's path gives (Proficient, 2). Weapons the player wrote themselves have no id in the list,
 * so they keep their level only on the weapon.
 */
export type WeaponLevels = Record<string, number>;

const inList = (id: string) => !!weaponById(id);

/** The level a list weapon takes on entering a slot: the saved one, or what the path gives, whichever is higher. A weapon the Hero has never held has no saved level. */
export function levelOnEntry(levels: WeaponLevels, weaponId: string, proficiencies: readonly string[]): 0 | 1 | 2 | 3 | 4 {
  const card = weaponById(weaponId);
  const given = card && isProficient(card, proficiencies) ? 2 : 0;
  return Math.max(levels[weaponId] ?? 0, given) as 0 | 1 | 2 | 3 | 4;
}

/** Saves the level of each weapon that is leaving a slot. A weapon saved with no level counts as 2 if it was proficient, 0 if not. */
export function levelsWhenLeaving(levels: WeaponLevels, leaving: readonly (Weapon | undefined)[]): WeaponLevels {
  const next = { ...levels };
  for (const w of leaving) if (w && w.name.trim() && inList(w.id)) next[w.id] = weaponLevel(w);
  return next;
}

/** Changing one copy changes every slot holding the same list weapon. Returns the loadout and levels after the player sets a level. */
export function setWeaponLevel(loadout: readonly Weapon[], levels: WeaponLevels, slot: number, level: 0 | 1 | 2 | 3 | 4): { loadout: Weapon[]; weaponLevels: WeaponLevels } {
  const id = loadout[slot]?.id;
  const shared = !!id && inList(id);
  const next = loadout.map((w, i) => (i === slot || (shared && w.id === id && w.name.trim()) ? { ...w, level, proficient: level >= 2 } : w));
  return { loadout: next, weaponLevels: shared ? { ...levels, [id!]: level } : { ...levels } };
}

/** The saved levels as the route accepts them: ids from the item list, whole numbers 0 to 4. Anything else refuses the lot. */
export function sanitizeWeaponLevels(raw: unknown): WeaponLevels | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: WeaponLevels = {};
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!inList(id) || typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 4) return null;
    out[id] = v;
  }
  return out;
}
