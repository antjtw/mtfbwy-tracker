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

/** Held abilities that change Fury damage, as reminders on the roll: the player decides if their condition is met */
export function furyRiders(abilityNames: readonly string[], damage: number): string[] {
  const has = (n: string) => abilityNames.some((a) => a.toLowerCase() === n.toLowerCase());
  const out: string[] = [];
  if (has("Terror tactics")) out.push("Terror tactics: +1 Fury damage against Frightened adversaries");
  if (has("Blood offering")) out.push(`Blood offering: on a melee hit, mark 1 Hit Point slot (never below 1) to add ${damage} Fury damage again`);
  if (has("Seeing red")) out.push(`Seeing red: after Major damage or worse, add ${damage} Fury damage twice to your next melee damage roll`);
  return out;
}

/** A melee attack: a melee weapon from the list, unarmed, or one the player wrote as Close or Melee */
export function isMelee(w: Weapon, slot: number): boolean {
  const item = weaponById(w.id);
  if (item) return item.range !== "Ranged";
  return slot === 0 || /\b(Close|Melee)\b/i.test(w.kind);
}

/** Adds "1d6" style dice to a dice record, leaving the input alone. Dice the roller has no model for are ignored. */
export function addDice<T extends Partial<Record<string, number>>>(dice: T, spec: string): T {
  const m = spec.match(/^(\d+)d(4|6|8|10|12|20)$/);
  if (!m) return dice;
  const key = `d${m[2]}`;
  return { ...dice, [key]: (dice[key] ?? 0) + Number(m[1]) };
}
