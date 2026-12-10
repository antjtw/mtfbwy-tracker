/** Tier of a character level: Tier 0 at level 1, Tier 1 at 2 to 4, Tier 2 at 5 to 8, Tier 3 from 9 */
export const tierOf = (level: number): 0 | 1 | 2 | 3 => (level <= 1 ? 0 : level <= 4 ? 1 : level <= 8 ? 2 : 3);
