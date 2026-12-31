import { payWillpower } from "./playRules";
import type { PathDieFeature } from "./effectsApply";
import type { Trait } from "./types";

/*
 * When a Hero may add their path die to a roll, and what it costs. Adding it marks Willpower only when one of the Hero's own
 * features covers that roll and says so; otherwise it is a plain row, there for when a teammate or the GM allows it.
 * The features come from content/effects/effects.json, not from reading their wording.
 */

/** The roll the dialogue is making */
export interface PathRoll {
  /** skill, trait, saving, attack, casting and the floating button are Dyad rolls; damage is a damage roll; die is a path die pressed by itself */
  kind: "skill" | "trait" | "saving" | "attack" | "casting" | "plain" | "damage" | "die";
  /** The trait of a saving roll */
  trait?: Trait;
  /** A damage roll from a melee weapon (see isMelee in furyDamage.ts) */
  melee?: boolean;
}

export interface PathDieRow {
  /** Stable for the panel: the die's resource key and which feature */
  id: string;
  /** "Add Sentinel die (3d4)" */
  label: string;
  /** The feature's name, or absent on a plain row */
  feature?: string;
  /** "Product of Magick: mark 1 Willpower." Absent on a plain row, and replaced by "Not enough Willpower" when it can't be afforded */
  help?: string;
  /** Slots it marks, doubled when Dying. Zero on a plain row and on a feature with no cost. */
  cost: number;
  costWhen: "use" | "success";
  /** The player can't afford it: the toggle is disabled */
  disabled: boolean;
  /** The ability whose once-per-rest use it marks */
  abilityKey?: string;
  /** The die's own resource key */
  die: string;
  /** How many d4 it adds */
  count: number;
}

export interface PathDieSheet {
  resources: readonly { key: string; name: string; count: number; spendable: boolean }[];
  pathFeatures: readonly PathDieFeature[];
}

export const isDyadRoll = (r: PathRoll) => r.kind !== "damage" && r.kind !== "die";

const covers = (f: PathDieFeature, r: PathRoll): boolean => {
  switch (f.covers) {
    case "dyad": return isDyadRoll(r);
    case "action": return isDyadRoll(r) && r.kind !== "saving";
    case "save.STR": return r.kind === "saving" && r.trait === "STR";
    case "melee-damage": return r.kind === "damage" && !!r.melee;
    case "damage": return r.kind === "damage";
  }
};

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
/** "Sentinel Die" is "Sentinel die" */
export const dieName = (name: string) => sentence(name);

/** "mark 1 Willpower" becomes "mark 2 Willpower" while Dying */
const withDying = (words: string, dying: boolean) => (dying ? words.replace(/mark (\d+) Willpower/, (_, n) => `mark ${Number(n) * 2} Willpower`) : words);

/**
 * The rows to show in "Add adjustments" for this roll. Nothing for a Hero with no path die, nothing on a path die pressed on its own.
 * `spent` is the Hero's saved uses, so a once-per-rest feature already used has no row.
 */
export function pathDiceRows(sheet: PathDieSheet, roll: PathRoll, state: { wpUsed: number; wpMax: number; dying: boolean; spent?: Record<string, number> }): PathDieRow[] {
  if (roll.kind === "die") return [];
  const rows: PathDieRow[] = [];
  for (const die of sheet.resources.filter((r) => !r.spendable)) {
    const label = `Add ${dieName(die.name)} (${die.count}d4)`;
    const pathId = die.key.replace(/^res:/, "");
    const feats = sheet.pathFeatures.filter((f) => f.pathId === pathId && covers(f, roll) && !(f.once && f.abilityKey && (state.spent?.[`ability:${f.abilityKey}`] ?? 0) > 0));
    if (!feats.length) {
      rows.push({ id: `${die.key}:plain`, label, cost: 0, costWhen: "use", disabled: false, die: die.key, count: die.count });
      continue;
    }
    for (const f of feats) {
      const cost = state.dying ? f.cost * 2 : f.cost;
      // A cost paid only on success never disables the row: mark what there is
      const short = f.costWhen === "use" && cost > 0 && state.wpMax - state.wpUsed < cost;
      rows.push({
        id: `${die.key}:${f.name}`,
        label,
        feature: f.name,
        help: short ? "Not enough Willpower" : `${f.name}: ${withDying(f.words, state.dying)}`,
        cost,
        costWhen: f.costWhen,
        disabled: short,
        die: die.key,
        count: die.count,
        ...(f.once && f.abilityKey ? { abilityKey: f.abilityKey } : {}),
      });
    }
  }
  return rows;
}

/** Only one path die may be added to each damage roll: switching one on switches the others off */
export function switchOnlyOne(on: Record<string, boolean>, id: string, value: boolean, damage: boolean): Record<string, boolean> {
  return damage && value ? { [id]: true } : { ...on, [id]: value };
}

/**
 * The Willpower the chosen rows add to the result's own change: a cost on use is always owed, a cost on success only when the roll
 * succeeded (a critical success counts, a failure and a critical failure do not).
 */
export function pathCostOwed(rows: readonly PathDieRow[], on: Record<string, boolean>, succeeded: boolean): number {
  return rows.reduce((n, r) => (on[r.id] && r.cost > 0 && (r.costWhen === "use" || succeeded) ? n + r.cost : n), 0);
}

/** Marks the cost on a final Willpower count. Already doubled for Dying, so it is never doubled twice. Never marks past the last slot. */
export const markPathCost = (used: number, max: number, owed: number) => payWillpower(used, max, owed, false);

/** The sentence said before it happens: "Guided Actions marks 1 Willpower." Empty when nothing is marked. */
export function costSentence(rows: readonly PathDieRow[], on: Record<string, boolean>, succeeded: boolean | null): string {
  return rows
    .filter((r) => on[r.id] && r.feature && r.cost > 0)
    .map((r) => `${r.feature} marks ${r.cost} Willpower${r.costWhen === "success" && succeeded === null ? " if you succeed" : ""}.`)
    .join(" ");
}

/** The Willpower marked once the result is left, as one number: the result's own change (clear or mark) and the path cost together. "Clear all" ends at none marked. */
export function willpowerAfter(used: number, max: number, change: { clear?: number | "all"; mark?: number }, pathCost: number): number {
  if (change.clear === "all") return 0; // a major critical success ends at none marked, as the rules say
  const clear = change.clear ?? 0;
  const first = Math.max(0, Math.min(max, used - clear + (change.mark ?? 0)));
  return Math.max(0, Math.min(max, first + pathCost));
}
