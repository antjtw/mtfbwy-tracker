import { SKILLS, TRAITS, TRAIT_NAMES, type Trait } from "./types";

/*
 * Which skills and saving rolls an ability gives Advantage or Disadvantage on, read from its wording
 * ("You have Advantage on Coercion rolls", "disadvantage on Insight rolls to detect deception").
 * Most of these are situational, so the sheet only flags them and names where they come from.
 */

/** One ability's effect on a roll, with its wording kept so the sheet can say when it applies */
export interface RollEffect {
  kind: "advantage" | "disadvantage";
  source: string;
  /** The condition, in the ability's own words, with the leading "You have" taken off */
  text: string;
  /** True when the wording ties it to a situation (when, while, against, to do something). Those are never applied on their own. */
  conditional: boolean;
}
export interface RollMods {
  advantage: string[];
  disadvantage: string[];
  effects: RollEffect[];
}
export interface RollModMap {
  skills: Record<string, RollMods>;
  saves: Partial<Record<Trait, RollMods>>;
}

const empty = (): RollMods => ({ advantage: [], disadvantage: [], effects: [] });

/** "You have Advantage on Coercion rolls." has no condition; "...Stealth rolls when concealing items" does */
export function isConditional(sentence: string, matchStart: number, matchEnd: number): boolean {
  const before = sentence.slice(0, matchStart);
  if (/\b(when|whenever|while|if|after|during|against|once)\b/i.test(before)) return true;
  const after = sentence.slice(matchEnd).replace(/^[\s,;]+|[\s.,;:!?]+$/g, "");
  if (!after) return false;
  // "...and Disadvantage on Deception rolls" is the next effect, not a condition on this one
  return !/^(and|or)\s+(dis)?advantage\b/i.test(after);
}

/**
 * The short form shown under a skill: the clause that carries the Advantage or Disadvantage, with any lead-in condition moved to
 * the end. "When concealing items, you have Advantage on Stealth rolls" becomes "Advantage on Stealth rolls when concealing items."
 * and "You ignore cold climates and you have Advantage on Perception rolls related to smell" becomes
 * "Advantage on Perception rolls related to smell." The ability's name is shown in bold beside it, so it is not repeated here.
 */
export function conciseCondition(sentence: string, matchStart = 0): string {
  const flat = sentence.trim().replace(/\s+/g, " ");
  const start = Math.max(0, matchStart - (sentence.length - sentence.trimStart().length));
  const before = flat.slice(0, start);
  let core = flat.slice(start).replace(/[\s.,;:!?]+$/, "");
  // Cut a second effect that follows ("..., and Disadvantage on Deception rolls")
  core = core.replace(/[,;]?\s+(and|or|but)\s+(you\s+(have|gain)\s+)?(dis)?advantage\b.*$/i, (m, _a, _b, _c, _d, off) => (off > 0 ? "" : m));
  const lead = before.match(/^(when|whenever|while|if|after|during|against|once)\b[^,]*/i)?.[0];
  if (lead) core = `${core} ${lead.charAt(0).toLowerCase()}${lead.slice(1)}`;
  core = core.charAt(0).toUpperCase() + core.slice(1);
  return `${core}.`;
}

export function rollModifiers(abilities: { name: string; text: string }[]): RollModMap {
  const out: RollModMap = { skills: {}, saves: {} };
  const note = (kind: "advantage" | "disadvantage", source: string, text: string, conditional: boolean, skill?: string, trait?: Trait) => {
    const slot = skill ? (out.skills[skill] ??= empty()) : (out.saves[trait!] ??= empty());
    if (!slot[kind].includes(source)) slot[kind].push(source);
    if (!slot.effects.some((e) => e.kind === kind && e.source === source)) slot.effects.push({ kind, source, text, conditional });
  };
  for (const a of abilities) {
    for (const sentence of a.text.split(/(?<=[.!?])\s+|\n/)) {
      // Advantage given to someone else isn't yours
      if (/\b(grant|gives?|allies|ally)\b/i.test(sentence) && !/\byou have\b/i.test(sentence)) continue;
      for (const m of sentence.matchAll(/\b(dis)?advantage on ([^.;:]*?)\brolls?\b/gi)) {
        const kind = m[1] ? "disadvantage" : "advantage";
        const segment = m[2];
        const start = m.index ?? 0;
        const conditional = isConditional(sentence, start, start + m[0].length);
        const text = conciseCondition(sentence, start);
        if (/saving/i.test(segment)) {
          for (const t of TRAITS) if (new RegExp(`\\b${TRAIT_NAMES[t]}\\b`, "i").test(segment)) note(kind, a.name, text, conditional, undefined, t);
        } else {
          for (const { name } of SKILLS) if (new RegExp(`\\b${name}\\b`, "i").test(segment)) note(kind, a.name, text, conditional, name);
        }
      }
    }
  }
  return out;
}
