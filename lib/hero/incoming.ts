/*
 * An adversary's attack coming at a Hero, worked out in two steps: the Incoming attack card (does it beat Evasion, and which trigger moves
 * change that) and the Incoming damage card (which threshold the damage reaches, and what it costs). Rules from the mechanics spec:
 * Evade +3 Evasion for 1 Willpower, Block adds STR or FOR for 1 Willpower, Improved evade +5 for 2 Willpower; damage order is
 * resistance (halve), then threshold reductions such as Stand firm, then armour last, each armour slot spent taking 1 off.
 */
export type EvasionMove = "evade" | "block" | "improved";

export interface MoveInfo {
  id: EvasionMove;
  label: string;
  /** Willpower marked on choosing it */
  cost: number;
  bonus: number;
  text: string;
}

export function evasionMoves(mods: { STR: number; FOR: number }): MoveInfo[] {
  const block = Math.max(mods.STR, mods.FOR);
  return [
    { id: "evade", label: "Evade", cost: 1, bonus: 3, text: "+3 Evasion" },
    { id: "block", label: "Block", cost: 1, bonus: block, text: `+${block} Evasion (your ${mods.FOR > mods.STR ? "FOR" : "STR"} modifier)` },
    { id: "improved", label: "Improved evade", cost: 2, bonus: 5, text: "+5 Evasion" },
  ];
}

export function attackResult(attack: number, evasion: number, chosen: readonly MoveInfo[]) {
  const total = evasion + chosen.reduce((n, m) => n + m.bonus, 0);
  return { evasion: total, hits: attack >= total, margin: attack - total, willpower: chosen.reduce((n, m) => n + m.cost, 0) };
}

export type Severity = "none" | "minor" | "major" | "severe" | "massive" | "death";
export interface Thresholds { minor: number; major: number; severe: number; massive: number }

/** Hit Point slots marked: below Minor none, then 1, 2, 3, 4. Twice the Massive number in one hit is instant death. */
export function severityOf(damage: number, t: Thresholds): { severity: Severity; slots: number } {
  if (damage >= t.massive * 2) return { severity: "death", slots: 4 };
  if (damage >= t.massive) return { severity: "massive", slots: 4 };
  if (damage >= t.severe) return { severity: "severe", slots: 3 };
  if (damage >= t.major) return { severity: "major", slots: 2 };
  if (damage >= t.minor) return { severity: "minor", slots: 1 };
  return { severity: "none", slots: 0 };
}

export interface DamageInput {
  damage: number;
  /** The Hero resists this damage: it is halved, rounded down, first */
  resist: boolean;
  /** Stand firm and other reductions from features, taken off after resistance */
  reduction: number;
  /** Armour slots spent: each takes 1 off, last */
  armour: number;
  /** Thresholds the damage drops by (Stand firm, Mental toughness), applied before armour */
  tiersDown?: number;
}

/** Drops damage by one threshold: it lands one step lower, at the top of the tier below. Twice Massive drops to Massive. */
export function dropTier(damage: number, t: Thresholds): number {
  if (damage >= t.massive * 2) return t.massive;
  for (const n of [t.massive, t.severe, t.major, t.minor]) if (damage >= n) return Math.min(damage, n - 1);
  return damage;
}

export type DamageMoveId = "standfirm" | "toughness" | "parry" | "slip";
export interface DamageMove { id: DamageMoveId; label: string; cost: number; text: string; /** a die is rolled and taken off */ roll?: boolean; /** only for Severe or worse */ severeOnly?: boolean }

/** Trigger moves on the damage card, offered only to a Hero who has the feature behind them */
export function damageMoves(has: (name: string) => boolean): DamageMove[] {
  const out: DamageMove[] = [];
  if (has("Stand firm")) out.push({ id: "standfirm", label: "Stand firm", cost: 1, severeOnly: true, text: "Severe or Massive damage drops by one threshold before armour" });
  if (has("Mental toughness")) out.push({ id: "toughness", label: "Mental toughness", cost: 1, text: "damage drops by one threshold" });
  if (has("Parry") || has("Duelist")) out.push({ id: "parry", label: "Parry", cost: 0, roll: true, text: "melee only: roll your Sentinel die and take it off the damage" });
  if (has("Slip the blade")) out.push({ id: "slip", label: "Slip the blade", cost: 0, roll: true, text: "roll your Sentinel die and take it off the damage, then move up to Close range" });
  return out;
}

export function damageResult(i: DamageInput, t: Thresholds) {
  const afterResist = i.resist ? Math.floor(i.damage / 2) : i.damage;
  let afterReduction = Math.max(0, afterResist - Math.max(0, i.reduction));
  for (let n = 0; n < (i.tiersDown ?? 0); n++) afterReduction = dropTier(afterReduction, t);
  const final = Math.max(0, afterReduction - Math.max(0, i.armour));
  const { severity, slots } = severityOf(final, t);
  return { afterResist, afterReduction, final, severity, slots };
}

const WORD: Record<Severity, string> = { none: "No damage got through", minor: "Minor", major: "Major", severe: "Severe", massive: "Massive", death: "Instant death" };
export const severityWord = (s: Severity) => WORD[s];

/** The last line of the card: "Mark 2 Hit Point slots (Major)" */
export function markLine(slots: number, severity: Severity, dying = false): string {
  const track = dying ? "Willpower" : "Hit Point";
  if (severity === "death") return "Twice the Massive threshold: the Hero is killed outright";
  if (slots === 0) return `Mark no ${track} slots: the damage is below the Minor threshold`;
  return `Mark ${slots} ${track} ${slots === 1 ? "slot" : "slots"} (${WORD[severity]})${dying ? ", on Willpower because you are Dying" : ""}`;
}
