import { applyDamage, type Severity } from "../damage";

/**
 * The conditions the sheet gives a Hero by itself when a track runs out (rulebook: Conditions, and "Running out of Willpower"):
 * the last Hit Point slot marked gives Dying, the last Willpower slot marked gives Unconscious. They are never taken away
 * automatically: the player clears them, as the rules say.
 */
type Track = { hpUsed: number; hpMax: number; wpUsed: number; wpMax: number };

const out = (used: number, max: number) => max > 0 && used >= max;

/** Conditions to add after a change from `before` to `after`, leaving out any the Hero already has */
export function conditionsToGain(before: Track, after: Track, have: readonly string[]): string[] {
  const gain: string[] = [];
  if (out(after.hpUsed, after.hpMax) && !out(before.hpUsed, before.hpMax) && !have.includes("dying")) gain.push("dying");
  if (out(after.wpUsed, after.wpMax) && !out(before.wpUsed, before.wpMax) && !have.includes("unconscious")) gain.push("unconscious");
  return gain;
}

/**
 * Where a damage level lands. With Hit Points left it marks Hit Points. With none left (Dying) it marks Willpower instead, the same
 * number of slots, and never goes past the last slot. Armour is marked by the player as usual.
 */
export function damageLands(hp: { used: number; max: number }, wp: { used: number; max: number }, severity: Severity) {
  const onHp = !out(hp.used, hp.max);
  const track = onHp ? hp : wp;
  const r = applyDamage(track.used, track.max, severity);
  return { field: onHp ? ("hp_used" as const) : ("wp_used" as const), ...r };
}
