import { weaponById } from "./data/itemSource";
import type { Weapon } from "./types";

/*
 * Fury damage goes on damage rolls for attacks with the weapons the Fury card names. Where the card is silent (the core Fury text only
 * says "your attacks") it goes on attacks with standard or advanced physical weapons, unarmed and natural weapons. Never powers or
 * abilities, slugthrowers, bowcasters, blasters or kyber weapons. A weapon the player wrote counts when it is typed as physical (PHY).
 */
export function furyApplies(w: Weapon, slot: number): boolean {
  const item = weaponById(w.id);
  if (item) return /^(Standard|Advanced) Physical Weapon$/i.test(item.type);
  if (slot === 0) return true; // unarmed and natural weapons
  return /\bPHY\b/i.test(w.kind);
}
