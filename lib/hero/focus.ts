/*
 * Focus and Countdowns, kept in the Hero's play record as plain numbers so they save and reset with everything else.
 *   focus:gm        present while the GM holds the Focus; absent means the Heroes do
 *   cd:<slug>       a standard Countdown: the number is how many Hero rolls are left before it ends
 */

export const FOCUS_KEY = "focus:gm";
export const CD_PREFIX = "cd:";
export const MAX_COUNTDOWN = 20;

export const countdownKey = (label: string) =>
  CD_PREFIX + label.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const isCountdownKey = (key: string) => /^cd:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key);

/** "cd:all-in" reads "All in" */
export function countdownLabel(key: string): string {
  const w = key.slice(CD_PREFIX.length).replace(/-/g, " ");
  return w.charAt(0).toUpperCase() + w.slice(1);
}

export interface Countdown {
  key: string;
  label: string;
  value: number;
}

export const countdownsOf = (used: Record<string, number>): Countdown[] =>
  Object.entries(used).filter(([k, v]) => isCountdownKey(k) && v > 0).map(([key, value]) => ({ key, label: countdownLabel(key), value }));

/** One Hero's roll ticks every standard Countdown down by 1. Returns the new values (0 means ended) and which ended. */
export function tickCountdowns(used: Record<string, number>): { next: Record<string, number>; ended: string[]; ticked: string[] } {
  const next: Record<string, number> = {};
  const ended: string[] = [];
  const ticked: string[] = [];
  for (const { key, value } of countdownsOf(used)) {
    next[key] = value - 1;
    ticked.push(key);
    if (value - 1 <= 0) ended.push(key);
  }
  return { next, ended, ticked };
}

export const gmHoldsFocus = (used: Record<string, number>) => !!used[FOCUS_KEY];
