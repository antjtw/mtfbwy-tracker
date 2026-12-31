import { weaponById } from "./data/itemSource";
import { computeHero } from "./engine";
import { armourSlots, chosenGear, weaponToLoadout } from "./equipment";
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

/**
 * The tracker's armour slots when what a Hero wears changes. A different armour starts with none marked. A shield on its own adds or
 * takes away slots without clearing the ones already marked, and marks never exceed the slots there are. Undefined when nothing changed.
 */
export function armourPatch(before: Hero["equipment"], after: Hero["equipment"], used = 0): { ar_max: number; ar_used: number } | undefined {
  const b = chosenGear(before);
  const a = chosenGear(after);
  if (b.armour?.id === a.armour?.id && b.shield?.id === a.shield?.id) return undefined;
  const max = armourSlots(after);
  return { ar_max: max, ar_used: b.armour?.id === a.armour?.id ? Math.min(used, max) : 0 };
}
