/**
 * The Critical failure table (d20), copied word for word from the rules: content/rules/rules.json, "major-critical-failure".
 * The rows have no full stop; show one when displaying them. The sheet never applies a row's effect: the player does.
 */
export const CRIT_FAILURE_TABLE: Record<number, string> = {
  20: "Nothing happens, count yourself lucky",
  19: "The GM gains an extra Despair",
  18: "Your weapon jams, overheats, or slips. You cannot use it until you spend a manoeuvre to recover it",
  17: "Your failure ripples outward. Choose one ally within short range. They must mark off 1 Willpower slot",
  16: "Your armour becomes compromised. Mark off 2 Armour slots",
  15: "Your incentive wanes. Mark off a further 3 Willpower slots",
  14: "The ground gives way or an explosion throws you. You are knocked Prone and pushed one range band from your target",
  13: "You are struck by lightning. Take deadly lightning damage appropriate to your level",
  12: "The balance has tipped. Your next Dyad Dice roll will be with Despair, regardless of the outcome",
  11: "Your senses are overwhelmed. You gain the Weakened condition",
  10: "It's over. They have the high ground. Mark off 3 Hit Point slots",
  9: "Hesitation costs you. An adversary in range makes a free attack against you before the GM makes a move",
  8: "Overwhelm creeps in. You cannot take the Focus again for a Countdown of 6",
  7: "The Force recoils from you. Lose access to all Force powers until your next short rest. If not Force-sensitive, gain the Frightened condition",
  6: "Your mind clouds. You cannot make trigger rolls until your next rest",
  5: "Your determination dwindles. Mark off 1 Willpower",
  4: "The GM gains a further 3 extra Despair",
  3: "Self doubt seeps in. You cannot benefit from Advantage until your next short rest",
  2: "You trip and hurt your head. Fall Prone, mark off 1 HP slot, remove one feature card until next rest",
  1: "Your mental toughness dwindles. Mark off 6 Willpower",
};

/** The row for a d20 result, with the full stop the rules leave off */
export const critFailureRow = (roll: number): string => {
  const t = CRIT_FAILURE_TABLE[roll] ?? "";
  return /[.!?]$/.test(t) ? t : `${t}.`;
};
