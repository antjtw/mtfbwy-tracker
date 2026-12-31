import { SKILLS, TRAITS, TRAIT_NAMES, type Trait } from "./types";

/*
 * Which skills and saving rolls an ability gives Advantage or Disadvantage on, read from its wording
 * ("You have Advantage on Coercion rolls", "disadvantage on Insight rolls to detect deception").
 * Most of these are situational, so the sheet only flags them and names where they come from.
 */

/** One ability's effect on a roll, with its wording kept so the sheet can say when it applies */
export interface RollEffect {
  /** "note" is plain wording with no Advantage or Disadvantage (a reroll): it never changes a roll and puts no marker on a row */
  kind: "advantage" | "disadvantage" | "note";
  source: string;
  /** The condition, in the ability's own words, with the leading "You have" taken off */
  text: string;
  /** True when the wording ties it to a situation (when, while, against, to do something). Those are never applied on their own. */
  conditional: boolean;
  /** The state that makes it hold ("fury"): while the Hero is in that state it counts as unconditional */
  state?: string;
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

/** The gains an ability lists for a state it puts you in: "enter Fury, gaining the following: 1. ... 2. ..." gives { state: "Fury", items } */
export function stateGains(text: string): { state: string; items: string[] } | null {
  const lines = text.split("\n");
  const at = lines.findIndex((l) => /\benter (\w+)\b[^.]*\b(?:gain|gaining|giving)\b[^.]*following/i.test(l));
  if (at < 0) return null;
  const state = lines[at].match(/\benter (\w+)\b/i)![1];
  const items: string[] = [];
  for (const l of lines.slice(at + 1)) {
    if (!/^\s*(\d+[.)]|[-•*])\s+/.test(l)) break;
    const t = l.replace(/^\s*(\d+[.)]|[-•*])\s+/, "").trim();
    items.push(t.charAt(0).toUpperCase() + t.slice(1));
  }
  return items.length ? { state, items } : null;
}

/** What a state is called in the card: "while in Fury" */
const STATE_WORD: Record<string, string> = {};

/**
 * Reads Advantage and Disadvantage on skills and saving rolls from an ability's wording. Three things matter beyond the dice:
 * "Strength based skill and saving rolls" means every Strength skill and the Strength saving roll; a list under "enter Fury, gaining
 * the following" only holds while that state lasts, so it is conditional and reads "...while in Fury"; and an effect with its own
 * condition ("when concealing items") keeps it.
 */
export function rollModifiers(abilities: { name: string; text: string }[]): RollModMap {
  const out: RollModMap = { skills: {}, saves: {} };
  const note = (kind: "advantage" | "disadvantage", source: string, text: string, conditional: boolean, skill?: string, trait?: Trait, state?: string) => {
    const slot = skill ? (out.skills[skill] ??= empty()) : (out.saves[trait!] ??= empty());
    if (!slot[kind].includes(source)) slot[kind].push(source);
    if (!slot.effects.some((e) => e.kind === kind && e.source === source)) slot.effects.push({ kind, source, text, conditional, ...(state ? { state } : {}) });
  };
  const traitsIn = (segment: string) => TRAITS.filter((t) => new RegExp(`\\b${TRAIT_NAMES[t]}\\b`, "i").test(segment));
  for (const a of abilities) {
    let state = ""; // the state a list of gains belongs to, while we are inside that list
    for (const rawLine of a.text.split("\n")) {
      const isItem = /^\s*(\d+[.)]|[-•*])\s+/.test(rawLine);
      const line = rawLine.replace(/^\s*(\d+[.)]|[-•*])\s+/, "");
      const enter = line.match(/\benter (\w+)\b[^.]*\b(?:gain|gaining|giving|you gain)\b[^.]*following/i);
      if (enter) state = enter[1];
      else if (!isItem) state = "";
      for (const sentence of line.split(/(?<=[.!?])\s+/)) {
        // Advantage given to someone else isn't yours
        if (/\b(grant|gives?|allies|ally)\b/i.test(sentence) && !/\byou have\b/i.test(sentence)) continue;
        for (const m of sentence.matchAll(/\b(dis)?advantage on ([^.;:]*?)\brolls?\b/gi)) {
          const kind = m[1] ? "disadvantage" : "advantage";
          const segment = m[2];
          const start = m.index ?? 0;
          const inState = !!state && isItem;
          const conditional = inState || isConditional(sentence, start, start + m[0].length);
          let text = conciseCondition(sentence, start);
          // "Strength based skill and saving rolls" reads as "Strength based rolls"
          text = text.replace(/\b(skill|skills)\s+(and|or)\s+saving\b/i, "").replace(/\s{2,}/g, " ").replace(/ rolls\b/i, " rolls");
          if (inState) {
            const word = STATE_WORD[state.toLowerCase()] ?? `in ${state}`;
            text = `${text.replace(/\.$/, "")} while ${word}.`;
          }
          const based = segment.match(/\b(\w+)[ -]based\b/i);
          const basedTrait = based ? TRAITS.find((t) => TRAIT_NAMES[t].toLowerCase() === based[1].toLowerCase()) : undefined;
          const wantsSave = /saving/i.test(segment);
          const wantsSkill = /\bskills?\b/i.test(segment) || (!wantsSave && !!basedTrait);
          if (basedTrait) {
            if (wantsSkill) for (const sk of SKILLS) if (sk.trait === basedTrait) note(kind, a.name, text, conditional, sk.name, undefined, inState ? state.toLowerCase() : undefined);
            if (wantsSave) note(kind, a.name, text, conditional, undefined, basedTrait, inState ? state.toLowerCase() : undefined);
          } else if (wantsSave) {
            for (const t of traitsIn(segment)) note(kind, a.name, text, conditional, undefined, t, inState ? state.toLowerCase() : undefined);
          } else {
            for (const { name } of SKILLS) if (new RegExp(`\\b${name}\\b`, "i").test(segment)) note(kind, a.name, text, conditional, name, undefined, inState ? state.toLowerCase() : undefined);
          }
        }
      }
    }
  }
  return out;
}
