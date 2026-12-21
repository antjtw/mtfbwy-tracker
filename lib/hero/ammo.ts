/*
 * Ammunition. A weapon with a Reload property has that many shots; each attack roll marks one, and a Lucky shot (a 12 on either die)
 * marks none. With every shot marked the attack is greyed until the Hero reloads (a manoeuvre). Marked shots are kept in the
 * Hero's play record as `ammo:<weapon id>`.
 */
export const AMMO_PREFIX = "ammo:";
export const MAX_SHOTS = 30;
export const ammoKey = (weaponId: string) => AMMO_PREFIX + weaponId;
export const isAmmoKey = (key: string) => /^ammo:[A-Za-z0-9_-]+$/.test(key);

/** Shots per load from a weapon's property tags ("Reload 6"), or 0 when it does not track shots */
export function reloadOf(tags: readonly string[]): number {
  for (const t of tags) {
    const m = t.match(/^Reload\s+(\d+)/i);
    if (m) return Math.min(MAX_SHOTS, Number(m[1]));
  }
  return 0;
}

/** A Lucky shot: a 12 on either Dyad die */
export const isLuckyShot = (balance: number, despair: number) => balance === 12 || despair === 12;

export const shotsLeft = (shots: number, marked: number) => Math.max(0, shots - marked);
