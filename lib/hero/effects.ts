import { ARCHETYPE_FEATURES } from "./data/archetypeFeatures";
import { CAREER_FEATURES, ORIGIN_FEATURES, SPECIES_FEATURES } from "./data/features";
import { SOURCE_PATHS } from "./data/pathSource";
import { SOURCE_SPECIES } from "./data/speciesSource";
import cards from "./data/cards.json";
import type { Trait } from "./types";

/*
 * The effects index. Every ability a Hero can have (cards, Path and archetype features, species, origins, careers) has one entry in
 * content/effects/effects.json that says what it changes on the sheet, and whether that holds all the time or only in a state
 * (Fury, an Assess stance, a Countdown). The ability's text stays the player's view; the effects are the machine view the sheet
 * calculates from, so Evasion, thresholds, attacks, saves and skills are worked out in one place.
 * `npm run effects:index` adds new abilities and refreshes their text, and keeps every reviewed entry as it was.
 */

export type EffectTarget =
  | "evasion"
  | "threshold.minor"
  | "threshold.major"
  | "hp"
  | "wp"
  | "speed"
  | "roll"
  | "attack"
  | "damage"
  | "unarmed.trait"
  | "unarmed.damage"
  | "armour"
  | `trait.${Trait}`
  | `save.${Trait}`
  | `skill.${string}`;

export type EffectValue = number | { trait: Trait } | { dice: string } | { resource: string };

export interface Effect {
  target: EffectTarget;
  /** add: a number added; set: replaces the value; use_trait: swaps the trait used; advantage, disadvantage, resist: roll and damage effects; note: wording shown under a skill or saving roll (a reroll, say) that never changes the roll */
  op: "add" | "set" | "use_trait" | "advantage" | "disadvantage" | "resist" | "note";
  value?: EffectValue;
  /** What it applies to ("melee", "unarmed", "PHY damage"), where the target alone isn't enough */
  scope?: string;
  /** Holds only in this state ("fury", "stance:target", "countdown"). Left out means it holds all the time. */
  state?: string;
  note?: string;
  /** Path die rows (op "add", value { resource: "path_die" }): the Willpower it costs, and when it is paid */
  cost?: number;
  costWhen?: "use" | "success";
  /** The words under the row after the feature's name: "mark 1 Willpower." */
  words?: string;
  /** Spent once per rest, and the use is marked on the ability (Targeted navigator) */
  once?: "rest";
  /** The name to show when the feature has a part with its own name (Siege Master's Overcharge) */
  label?: string;
}

export type AbilityKind = "card" | "archetype" | "path" | "species" | "subspecies" | "origin" | "career";

export interface AbilityRef {
  key: string;
  kind: AbilityKind;
  /** Where it comes from: a card's Path and archetype, a species, an origin and so on */
  source: string;
  name: string;
  text: string;
}

export interface IndexEntry extends AbilityRef {
  /** What the wording touches, found automatically; a prompt for the review, not a decision */
  tags: string[];
  /** A state the wording mentions ("fury", "stance", "countdown", "per-rest"), found automatically */
  hint: string[];
  /** todo: not yet read; done: effects below are complete; narrative: reviewed and changes nothing the sheet calculates */
  review: "todo" | "done" | "narrative";
  /** The state this holds only in, when the whole ability is temporary */
  temporary?: string;
  effects: Effect[];
  /** Why it is narrative, or what the effects leave out (a trigger move, a cost, an effect on allies) */
  note?: string;
}

const slug = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Every ability in the rules data, each with a stable key. Used to build the index and to check it is complete. */
export function enumerateAbilities(): AbilityRef[] {
  const out: AbilityRef[] = [];
  for (const c of cards as { id: string; name: string; content: string; sourceName: string; archetype: string; path: string }[]) {
    out.push({ key: `card:${c.id}`, kind: "card", source: [c.path || c.sourceName, c.archetype].filter(Boolean).join(" / "), name: c.name, text: c.content });
  }
  for (const [k, feats] of Object.entries(ARCHETYPE_FEATURES)) for (const f of feats) out.push({ key: `archetype:${k}:${slug(f.name)}`, kind: "archetype", source: k, name: f.name, text: f.text });
  for (const p of SOURCE_PATHS) for (const s of p.sections) out.push({ key: `path:${p.id}:${slug(s.title)}`, kind: "path", source: p.id, name: s.title, text: s.text });
  for (const [id, feats] of Object.entries(SPECIES_FEATURES)) for (const f of feats) out.push({ key: `species:${id}:${slug(f.name)}`, kind: "species", source: id, name: f.name, text: f.text });
  for (const s of SOURCE_SPECIES) for (const o of s.kinds?.options ?? []) for (const f of o.features) out.push({ key: `subspecies:${s.id}/${o.id}:${slug(f.name)}`, kind: "subspecies", source: `${s.id}/${o.id}`, name: f.name, text: f.text });
  for (const [id, feats] of Object.entries(ORIGIN_FEATURES)) for (const f of feats) out.push({ key: `origin:${id}:${slug(f.name)}`, kind: "origin", source: id, name: f.name, text: f.text });
  for (const [id, feats] of Object.entries(CAREER_FEATURES)) for (const f of feats) out.push({ key: `career:${id}:${slug(f.name)}`, kind: "career", source: id, name: f.name, text: f.text });
  // A key must never repeat: a clash gets a numeric suffix, in order
  const seen = new Map<string, number>();
  return out.map((a) => {
    const n = (seen.get(a.key) ?? 0) + 1;
    seen.set(a.key, n);
    return n === 1 ? a : { ...a, key: `${a.key}-${n}` };
  });
}

const TAGS: [string, RegExp][] = [
  ["evasion", /\bevasion\b/i],
  ["threshold", /damage threshold|\bthreshold\b/i],
  ["attack", /attack (roll|modifier|move)|unarmed|natural weapon/i],
  ["damage", /\bdamage\b/i],
  ["roll", /\b(advantage|disadvantage)\b/i],
  ["save", /saving roll/i],
  ["resist", /\b(resist|resistance|immune|immunity)\b/i],
  ["slots", /(hit point|willpower|armour) slots?/i],
  ["speed", /\b(speed|move twice|twice your)\b/i],
  ["trait", /\b(strength|agility|resilience|force|intelligence|presence) \((str|agi|res|for|int|pre)\) modifier/i],
  ["instead", /instead of|in place of/i],
];
const HINTS: [string, RegExp][] = [
  ["fury", /\bfur(y|ious)\b/i],
  ["stance", /\bstance\b/i],
  ["countdown", /\bcountdown\b/i],
  ["per-rest", /\bonce per (short|full) rest\b|\bper (short|full) rest\b/i],
  ["while", /\bwhile\b/i],
];
export const tagsOf = (text: string) => TAGS.filter(([, re]) => re.test(text)).map(([t]) => t);
export const hintsOf = (text: string) => HINTS.filter(([, re]) => re.test(text)).map(([t]) => t);
