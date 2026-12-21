/*
 * Watched interrupts: abilities that step in when a slot track runs out. The sheet notices the moment the last Hit Point or Willpower
 * slot is marked and asks "Use Two hearts?"; it never spends the use without an answer. Each is once per full rest.
 */
export interface Interrupt {
  name: string;
  track: "hp" | "wp";
  /** Slots left marked after it works: the track keeps one slot clear */
  leaves: 1;
  /** What it asks, in the card */
  ask: string;
  /** A rider the table must handle, shown after it is used */
  note?: string;
}

export const INTERRUPTS: Interrupt[] = [
  { name: "Two hearts", track: "hp", leaves: 1, ask: "Clear 1 Hit Point slot and avoid Dying." },
  { name: "Tragic Resilience", track: "hp", leaves: 1, ask: "Drop to 1 Hit Point slot instead of 0." },
  { name: "Get back up", track: "hp", leaves: 1, ask: "Get back up with 1 Hit Point." },
  { name: "Transcendent will", track: "wp", leaves: 1, ask: "Remain at 1 Willpower instead of 0.", note: "You may also clear one condition affecting you." },
  { name: "Nothing Left to Lose", track: "wp", leaves: 1, ask: "Clear 1 Willpower slot and gain Advantage on your next action roll." },
];

const norm = (s: string) => s.trim().toLowerCase();

/** Whether a track just ran out: the last slot was marked by this change */
export function justRanOut(before: { used: number; max: number }, after: { used: number; max: number }): boolean {
  return after.max > 0 && after.used >= after.max && !(before.used >= before.max);
}

/** The interrupts a Hero holds for a track, with uses left. `held` is the sheet's abilities; `used` is the play record. */
export function offers(track: "hp" | "wp", held: readonly { key: string; name: string; uses?: number }[], used: Record<string, number>): (Interrupt & { key: string; left: number })[] {
  return INTERRUPTS.filter((i) => i.track === track).flatMap((i) => {
    const a = held.find((h) => norm(h.name) === norm(i.name));
    if (!a) return [];
    const left = (a.uses ?? 1) - (used[`ability:${a.key}`] ?? 0);
    return left > 0 ? [{ ...i, key: a.key, left }] : [];
  });
}

/** The used-slot count after the interrupt works */
export const afterInterrupt = (max: number, i: Pick<Interrupt, "leaves">) => Math.max(0, max - i.leaves);
