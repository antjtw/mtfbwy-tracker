/*
 * The rules the sheet applies when a Hero uses something, kept apart from the screen so they can be tested.
 * Source: the mechanics interaction spec (shared systems, Fury worked example).
 */

/** The Willpower an ability costs up front, from its cost text. Post-roll costs ("1 on success") and "None" are not paid on press. */
export function costOf(text: string | undefined): number {
  if (!text) return 0;
  const t = text.trim();
  if (/on success/i.test(t)) return 0;
  const m = t.match(/^(\d+)/);
  return m ? Number(m[1]) : 0;
}

/** Fury damage by Hero level: +2 at level 1, +3 at 4, +4 at 7, +5 at 10 */
export function furyDamage(level: number): number {
  return level >= 10 ? 5 : level >= 7 ? 4 : level >= 4 ? 3 : 2;
}

export interface Payment {
  /** Willpower slots marked after paying */
  used: number;
  /** What was paid: doubled when Dying, and never more than the slots left */
  paid: number;
  /** What the rules asked for, so a short payment can be said out loud */
  owed: number;
}

/** Marks Willpower for a cost. Dying doubles it. Never marks past the last slot; `owed` says what was asked. */
export function payWillpower(used: number, max: number, cost: number, dying: boolean): Payment {
  const owed = dying ? cost * 2 : cost;
  const paid = Math.max(0, Math.min(owed, max - used));
  return { used: used + paid, paid, owed };
}

/** Why Enter Fury is unavailable, or null when it is open */
export function furyBlocked(o: { dying: boolean; unconscious: boolean; hpUsed: number; hpMax: number }): string | null {
  if (o.dying) return "You are Dying";
  if (o.unconscious) return "You are Unconscious";
  if (o.hpMax > 0 && o.hpUsed >= o.hpMax) return "No Hit Point slots left";
  return null;
}

/** Fury ends the moment the last Hit Point slot is marked */
export function furyEndsOnHp(o: { hpUsed: number; hpMax: number }): boolean {
  return o.hpMax > 0 && o.hpUsed >= o.hpMax;
}

/**
 * Gaining Dying or Unconscious ends Fury; the one that ended it comes back, or null when Fury goes on. Deathless Fury carries a Hero
 * through Dying only, and Juggernaut's Resolve through Unconscious only, while every Willpower slot is marked.
 */
export function furyEndedBy(gained: readonly string[], o: { deathless: boolean; juggernaut: boolean; wpUsed: number; wpMax: number }): "dying" | "unconscious" | null {
  if (gained.includes("dying") && !o.deathless) return "dying";
  if (gained.includes("unconscious") && !(o.juggernaut && o.wpMax > 0 && o.wpUsed >= o.wpMax)) return "unconscious";
  return null;
}
