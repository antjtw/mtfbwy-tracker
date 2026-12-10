import { armourById, weaponById } from "./data/itemSource";
import { computeHero } from "./engine";
import { weaponToLoadout } from "./equipment";
import { buildSheet } from "./sheet";
import type { Hero } from "./types";

/** Puts the chosen weapon in the primary slot of the loadout, keeping the other slots as they are */
export function applyEquipment(hero: Hero): Hero {
  const weapon = hero.equipment?.weaponId ? weaponById(hero.equipment.weaponId) : undefined;
  if (!weapon) return hero;
  const loadout = buildSheet(hero).loadout.map((w) => ({ ...w }));
  loadout[1] = weaponToLoadout(weapon, computeHero(hero).weaponProficiencies);
  return { ...hero, play: { used: {}, ...(hero.play ?? {}), loadout } };
}

/** The tracker's armour slots when the armour pick changes: the armour's score, with none marked. Undefined when nothing changed. */
export function armourPatch(before: Hero["equipment"], after: Hero["equipment"]): { ar_max: number; ar_used: number } | undefined {
  if (before?.armourId === after?.armourId) return undefined;
  return { ar_max: after?.armourId ? (armourById(after.armourId)?.protection ?? 0) : 0, ar_used: 0 };
}
