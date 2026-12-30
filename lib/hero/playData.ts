import { TRAITS, type InventoryItem, type Trait, type Weapon } from "./types";
import { stepBonus, weaponLevel } from "./weaponLevel";

/*
 * The things a player keeps on the sheet that the build doesn't decide: weapons, items, credits and notes.
 * Everything coming from the browser is cleaned here before it is saved.
 */

export const LOADOUT_SLOTS = ["Unarmed attack", "Primary weapon", "Secondary weapon"] as const;
export const MAX_ITEMS = 100;
export const MAX_CREDITS = 999_999_999;
export const NOTES_MAX = 10_000;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max) : "");

export type DieKey = "d4" | "d6" | "d8" | "d10" | "d12" | "d20";

/** "1d6+1", "2d6 + 1d4 - 1", "3": the dice to throw and the flat number to add. Null when it isn't damage we can read. */
export function parseDamage(text: string): { dice: Partial<Record<DieKey, number>>; flat: number } | null {
  const t = text.toLowerCase().replace(/\s+/g, "").replace(/−/g, "-");
  if (!t || !/^[+-]?(\d+d(4|6|8|10|12|20)|\d+)([+-](\d+d(4|6|8|10|12|20)|\d+))*$/.test(t)) return null;
  const dice: Partial<Record<DieKey, number>> = {};
  let flat = 0;
  for (const m of t.matchAll(/([+-]?)(\d+)(?:d(\d+))?/g)) {
    const sign = m[1] === "-" ? -1 : 1;
    const n = Number(m[2]);
    if (m[3]) {
      if (sign < 0) return null; // taking dice away isn't a thing
      const key = `d${m[3]}` as DieKey;
      dice[key] = (dice[key] ?? 0) + n;
    } else flat += sign * n;
  }
  const total = Object.values(dice).reduce((a, b) => a + b, 0);
  if (total > 24) return null;
  return { dice, flat };
}

export function sanitizeWeapon(raw: unknown): Weapon | null {
  if (!raw || typeof raw !== "object") return null;
  const w = raw as Record<string, unknown>;
  const trait = TRAITS.includes(w.trait as Trait) ? (w.trait as Trait) : "STR";
  const damage = str(w.damage, 40).trim();
  // A level is a whole number from 0 to 4, or the weapon is refused; with none, proficient or not stands in for 2 or 0
  if (w.level !== undefined && !(Number.isInteger(w.level) && (w.level as number) >= 0 && (w.level as number) <= 4)) return null;
  const level = w.level as 0 | 1 | 2 | 3 | 4 | undefined;
  return { id: str(w.id, 40) || "w", name: str(w.name, 60).trim(), kind: str(w.kind, 60).trim(), trait, proficient: level !== undefined ? level >= 2 : w.proficient !== false, ...(level !== undefined ? { level } : {}), damage: damage && parseDamage(damage) ? damage : "", ...(str(w.note, 200).trim() ? { note: str(w.note, 200).trim() } : {}) };
}

/** The three loadout slots, always three, in order */
export function sanitizeLoadout(raw: unknown): Weapon[] | null {
  if (!Array.isArray(raw) || raw.length > LOADOUT_SLOTS.length) return null;
  const out = raw.map(sanitizeWeapon);
  return out.every(Boolean) ? (out as Weapon[]) : null;
}

export function sanitizeInventory(raw: unknown): InventoryItem[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_ITEMS) return null;
  const out: InventoryItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") return null;
    const o = r as Record<string, unknown>;
    const name = str(o.name, 80).trim();
    if (!name) continue;
    const itemId = typeof o.itemId === "string" && /^[a-z0-9-]{1,80}$/.test(o.itemId) ? o.itemId : undefined;
    out.push({ id: str(o.id, 40) || `i${out.length}`, ...(itemId ? { itemId } : {}), name, qty: Math.max(1, Math.min(9999, Math.floor(Number(o.qty)) || 1)), note: str(o.note, 200).trim() });
  }
  return out;
}

export const sanitizeCredits = (raw: unknown): number | null => (typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, Math.min(MAX_CREDITS, Math.floor(raw))) : null);
export const sanitizeNotes = (raw: unknown): string | null => (typeof raw === "string" ? str(raw, NOTES_MAX) : null);

/** The attack modifier for a weapon: its trait, plus the proficiency bonus when proficient */
export const attackModifier = (w: Weapon, traits: Record<Trait, number>, proficiencyBonus: number) => traits[w.trait] + weaponBonus(w, proficiencyBonus);

/** What the weapon's level adds to the roll to hit. Never part of damage. */
export const weaponBonus = (w: Weapon, proficiencyBonus: number) => stepBonus(weaponLevel(w), proficiencyBonus);

/** Only conditions the rules list, each once, in the order given */
export function sanitizeConditions(raw: unknown, known: readonly string[]): string[] | null {
  if (!Array.isArray(raw) || raw.length > 40) return null;
  const out: string[] = [];
  for (const r of raw) {
    if (typeof r !== "string" || !known.includes(r)) return null;
    if (!out.includes(r)) out.push(r);
  }
  return out;
}
