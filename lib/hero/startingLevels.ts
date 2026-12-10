import { cardProblems } from "./cardEligibility";
import { entryProblems, levelInfo } from "./levelup";
import type { Card, Hero } from "./types";

/** Problems with the levels taken while building (a Hero that starts above level 1): each level's picks and card must be legal */
export function startingLevelProblems(hero: Hero, cards: readonly Card[]): string[] {
  const out: string[] = [];
  hero.levelLog.forEach((entry, i) => {
    const level = i + 2;
    const info = levelInfo(hero, level);
    if (!info) {
      out.push(`Level ${level} isn’t open yet`);
      return;
    }
    out.push(...entryProblems(info.base, entry).map((m) => `Level ${level}: ${m}`), ...cardProblems(info.base, entry, cards as Card[]).map((m) => `Level ${level}: ${m}`));
  });
  return out;
}
