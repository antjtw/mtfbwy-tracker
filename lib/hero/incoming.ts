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
}

export function damageResult(i: DamageInput, t: Thresholds) {
  const afterResist = i.resist ? Math.floor(i.damage / 2) : i.damage;
  const afterReduction = Math.max(0, afterResist - Math.max(0, i.reduction));
  const final = Math.max(0, afterReduction - Math.max(0, i.armour));
  const { severity, slots } = severityOf(final, t);
  return { afterResist, afterReduction, final, severity, slots };
}

const WORD: Record<Severity, string> = { none: "No damage got through", minor: "Minor", major: "Major", severe: "Severe", massive: "Massive", death: "Instant death" };
export const severityWord = (s: Severity) => WORD[s];

/** The last line of the card: "Mark 2 Hit Point slots (Major)" */
export function markLine(slots: number, severity: Severity): string {
  if (severity === "death") return "Twice the Massive threshold: the Hero is killed outright";
  if (slots === 0) return "Mark no Hit Point slots: the damage is below the Minor threshold";
  return `Mark ${slots} Hit Point ${slots === 1 ? "slot" : "slots"} (${WORD[severity]})`;
}
