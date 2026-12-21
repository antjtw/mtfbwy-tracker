/*
 * Area powers: one roll compared against every adversary in range, one damage roll applied to each that was beaten. The Willpower and
 * Despair from the roll's outcome apply once, however many targets. (Mechanics spec, pattern 5 and the Concussive Wave worked example.)
 */
export type AreaDamage = "sentinel" | "fury" | "none";

export interface AreaPower {
  /** The ability's name as the sheet lists it */
  name: string;
  /** Willpower marked on press */
  cost: number;
  /** Extra Willpower marked when the roll hits at least one target */
  costOnHit?: number;
  range: "Near" | "Close";
  /** casting: the Hero's casting modifier for this kind; attack: their unarmed attack modifier */
  roll: { type: "casting"; kind: string } | { type: "attack" };
  damage: AreaDamage;
  /** What happens to each adversary that is hit */
  rider: string;
  /** Only available while in this state */
  requires?: "fury";
  /** Needs the Hero to hold the Focus (a warning, never a block) */
  focus: boolean;
}

export const AREA_POWERS: AreaPower[] = [
  { name: "Concussive Wave", cost: 1, range: "Near", roll: { type: "casting", kind: "Force casting" }, damage: "sentinel", rider: "falls Prone", focus: true },
  { name: "System shatterer", cost: 1, range: "Near", roll: { type: "attack" }, damage: "fury", rider: "falls Prone", requires: "fury", focus: false },
  { name: "Ichor bind", cost: 0, costOnHit: 1, range: "Close", roll: { type: "casting", kind: "Magick casting" }, damage: "none", rider: "is Restrained", focus: false },
];

export const powerFor = (name: string) => AREA_POWERS.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());

/** Adversary Difficulty is flat by tier: 12 plus the tier's proficiency bonus */
export const DIFFICULTIES = [
  { value: 14, label: "Difficulty 14 (Tier 1)" },
  { value: 16, label: "Difficulty 16 (Tier 2)" },
  { value: 18, label: "Difficulty 18 (Tier 3)" },
  { value: 20, label: "Difficulty 20 (Mythical)" },
] as const;

/** Which targets one roll beat. A major critical success beats them all; a major critical failure beats none. */
export function compareTargets(total: number, difficulties: readonly number[], kind?: string): boolean[] {
  if (kind === "major_critical_success") return difficulties.map(() => true);
  if (kind === "major_critical_failure") return difficulties.map(() => false);
  return difficulties.map((d) => total >= d);
}

/** The roll counts as a success if it beats at least one target */
export const beatsAny = (hits: readonly boolean[]) => hits.some(Boolean);
