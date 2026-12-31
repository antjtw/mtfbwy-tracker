import type { Weapon } from "./types";

/** The tier names in order. Mastery sits above Expertise; nothing in the app gives a skill Mastery yet, but a weapon can be set to it. */
export const TIER_NAMES = ["Untrained", "Trained", "Proficient", "Expertise", "Mastery"] as const;

/** What a training step adds: nothing, half the proficiency bonus (rounded down), all of it, double it (Expertise and Mastery). Skills and weapons share it. */
export const stepBonus = (step: number, proficiencyBonus: number): number => [0, Math.floor(proficiencyBonus / 2), proficiencyBonus, proficiencyBonus * 2, proficiencyBonus * 2][step] ?? 0;

/** A weapon's level: the saved one, or for a weapon saved before levels existed, Proficient (2) when it was proficient and Untrained (0) when not */
export const weaponLevel = (w: Pick<Weapon, "proficient" | "level">): 0 | 1 | 2 | 3 | 4 => w.level ?? (w.proficient ? 2 : 0);

/** Mastery always rolls with Advantage */
export const MASTERY = 4;

/** The name of a weapon level on the sheet ("Proficient"), or null when untrained */
export const weaponLevelName = (level: number): string | null => (level > 0 ? TIER_NAMES[level] ?? null : null);
