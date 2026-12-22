/**
 * What the conditions do on their own. Unconditional effects are applied by the sheet (Weakened and Dying put Disadvantage on every
 * action roll; Dying doubles the Willpower penalty; Weakened and Dying halve Speed; Immobilised sets it to 0). Effects that depend on
 * the situation travel as reminders on the roll card, because only the table knows whether the source is in sight.
 */
export type Reminder = { kind: "advantage" | "disadvantage"; source: string; text: string };

const has = (active: readonly string[], id: string) => active.includes(id);

/** Sources of Disadvantage that always apply to an action roll. */
export function conditionDisadvantage(active: readonly string[]): string[] {
  const out: string[] = [];
  if (has(active, "weakened")) out.push("Weakened");
  if (has(active, "dying")) out.push("Dying");
  return out;
}

/** Condition effects that depend on the situation, shown as reminders. `kind` is the roll's kind. */
export function conditionReminders(active: readonly string[], kind: string): Reminder[] {
  const out: Reminder[] = [];
  if (has(active, "frightened") && kind !== "die") out.push({ kind: "disadvantage", source: "Frightened", text: "Disadvantage on Dyad rolls while the source of your fear is in sight" });
  if (has(active, "prone") && kind === "attack") out.push({ kind: "disadvantage", source: "Prone", text: "Your attacks are made with Disadvantage" });
  return out;
}

/** Dying doubles the penalty Willpower slots put on rolls. */
export const penaltyFactor = (active: readonly string[]) => (has(active, "dying") ? 2 : 1);

/** Multiplier on Speed from conditions. */
export function speedFactor(active: readonly string[]): { factor: number; why: string[] } {
  if (has(active, "immobilised")) return { factor: 0, why: ["Immobilised"] };
  const why = ["weakened", "dying"].filter((c) => has(active, c));
  return { factor: why.length ? 0.5 : 1, why: why.map((w) => w[0].toUpperCase() + w.slice(1)) };
}

/** Conditions that stop or warn against taking the Focus. */
export function focusWarning(active: readonly string[]): string | null {
  if (has(active, "stunned")) return "Stunned: you cannot take the Focus";
  if (has(active, "unconscious")) return "Unconscious: you cannot take the Focus";
  return null;
}

/** Conditions that last a Countdown (6) unless something ends them sooner */
const TIMED: Record<string, number> = { weakened: 6, immobilised: 6 };
export const conditionCountdown = (id: string): number | null => TIMED[id] ?? null;

export const TIMED_PREFIX = "timed:";

/**
 * A timed condition ends with the Hero's own Countdown, whoever's roll ran it down and however it was ended. A condition is marked
 * once its Countdown is seen; a marked condition with no Countdown left is over. `countdowns` are the labels of this Hero's own.
 */
export function timedSteps(active: readonly string[], used: Record<string, number>, countdowns: readonly string[], name: (id: string) => string) {
  const has = (id: string) => countdowns.some((l) => l.toLowerCase() === name(id).toLowerCase());
  const marked = (id: string) => !!used[`${TIMED_PREFIX}${id}`];
  const timed = active.filter((id) => conditionCountdown(id));
  return {
    mark: timed.filter((id) => !marked(id) && has(id)),
    end: timed.filter((id) => marked(id) && !has(id)),
    unmark: Object.keys(used).filter((k) => k.startsWith(TIMED_PREFIX)).map((k) => k.slice(TIMED_PREFIX.length)).filter((id) => !active.includes(id)),
  };
}
