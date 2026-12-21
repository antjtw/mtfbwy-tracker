/**
 * Target Score work (rituals and downtime moves): a running total of progress towards a Target, each roll counting against a Difficulty.
 * The rules table: Major critical success completes it, Minor critical success counts the dice total doubled, a success or a failure with
 * Balance counts the full total, a success with Despair counts the full total, a failure with Despair or a Major critical failure adds nothing.
 * One piece of work at a time, kept in the Hero's play record.
 */
export const TS_TARGET = "ts:target";
export const TS_DIFFICULTY = "ts:difficulty";
export const TS_PROGRESS = "ts:progress";
export const TS_KEYS: readonly string[] = [TS_TARGET, TS_DIFFICULTY, TS_PROGRESS];
export const isTargetKey = (k: string) => TS_KEYS.includes(k);
export const MAX_TS = 999;

export function progressFor(kind: string, total: number, target: number): { added: number; complete: boolean; note: string } {
  const t = Math.max(0, total);
  switch (kind) {
    case "major_critical_success": return { added: target, complete: true, note: "Major critical success: the work is done" };
    case "minor_critical_success": return { added: t * 2, complete: false, note: `Minor critical success: ${t} doubled` };
    case "failure_with_despair": return { added: 0, complete: false, note: "Failure with Despair: no progress" };
    case "major_critical_failure": return { added: 0, complete: false, note: "Major critical failure: no progress (the GM may erase earlier progress)" };
    default: return { added: t, complete: false, note: `${t} added` };
  }
}

/** The modifier and the note for the tool used: none is a -12 penalty, proficiency adds 1d6, expertise 2d6 (added in the roller's more options) */
export function toolEffect(tool: "none" | "proficient" | "expertise"): { modifier: number; note: string } {
  if (tool === "none") return { modifier: -12, note: "No proper tool or kit: -12 to the roll" };
  return { modifier: 0, note: tool === "expertise" ? "Add +2d6 from your tool (expertise) with more options" : "Add +1d6 from your tool with more options" };
}
