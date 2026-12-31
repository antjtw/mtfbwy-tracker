import { halfLanguages, isHalfHuman, otherHalfOf, speciesOf, speciesFeaturesOf } from "./halfHuman";
import { weaponLevel } from "./weaponLevel";
import { effectRows, noteRows, pathDieFeatures, type EffectRow, type PathDieFeature } from "./effectsApply";
import { ancestryOf, ORIGIN_LANGUAGES } from "./ancestry";
import { ARCHETYPE_FEATURES, archetypeKey, CAREER_BY_ID, PATH_BY_ID, progressionFor, SPECIES_BY_ID } from "./data";
import { SPECIES_LANGUAGES } from "./data/languages";
import { CAREER_FEATURES, ORIGIN_FEATURES, SPECIES_FEATURES } from "./data/features";
import { abilityKind, type AbilityKind } from "./abilityKind";
import { computeHero, TIER0_KEY } from "./engine";
import { rollModifiers, type RollModMap } from "./rollModifiers";
import { weaponById } from "./data/itemSource";
import { careerGear, chosenGear, equippedArmour, equippedShield, type CareerGear } from "./equipment";
import { isProficient } from "./proficiency";
import { LOADOUT_SLOTS, parseDamage } from "./playData";
import type { Card, Hero, InventoryItem, LedgerRow, ProficiencyStep, Trait, Weapon } from "./types";
import { SKILLS, TRAITS } from "./types";

/*
 * What the character sheet tabs show, as plain data a page can hand to the browser.
 * Everything here is computed from the Hero; the only thing kept is which uses are spent (Hero.play).
 */

/** "rest" is a use that comes back after either rest ("once per rest") */
export type Refresh = "short" | "full" | "rest" | "session" | "encounter" | "scene";

export interface SheetAbility {
  key: string;
  name: string;
  source: string;
  text: string;
  kind: AbilityKind;
  /** Willpower cost, for cards */
  cost?: string;
  /** Present when the text says it can be used once per rest, session or the like */
  per?: Refresh;
  /** How many times it can be used between resets: "twice per full rest" is 2, "once per" is 1. Only set with `per`. */
  uses?: number;
  /** When the uses are a resource's ("a number of times as listed in the Fury section"), that resource's key: the count is shared with it */
  resourceKey?: string;
}

export interface SheetResource {
  key: string;
  name: string;
  label: string;
  /** Dice or marks you hold */
  count: number;
  /** Uses that get spent (Fury, Assess); a die you roll isn't spent */
  spendable: boolean;
  refresh?: Refresh;
  note?: string;
}

export interface Sheet {
  name: string;
  /** The Hero's picture, a path under /portraits */
  portrait?: string;
  level: number;
  complete: boolean;
  issues: string[];
  traits: { trait: Trait; modifier: number }[];
  saves: { trait: Trait; modifier: number; proficient: boolean }[];
  skills: { skill: string; trait: Trait; modifier: number; step: ProficiencyStep; sources: string[] }[];
  proficiencyBonus: number;
  evasion: number;
  /** Metres, and the same distance in 1.5m grid squares */
  speed: { metres: number; squares: number; note: string };
  casting: { kind: string; modifier: number }[];
  languages: string;
  thresholds: { minor: number; major: number; severe: number; massive: number };
  /** What builds each number, for the breakdown page */
  ledgers: {
    traits: Record<Trait, LedgerRow[]>;
    minor: LedgerRow[];
    major: LedgerRow[];
    evasion: LedgerRow[];
    proficiency: LedgerRow[];
  };
  /** One entry per level gained after the first: what was picked */
  progress: { level: number; path: string; picks: string[] }[];
  proficiencies: { weapons: string[]; tools: string[]; speaks: string[]; understands: string[]; other: string };
  /** Unarmed, primary, secondary: always three, in order */
  loadout: Weapon[];
  /** The Hero's saved level for each item-list weapon, kept when it leaves a slot */
  weaponLevels: Record<string, number>;
  /** The path-die features the Hero holds: when they may add their die, and what it costs */
  pathFeatures: PathDieFeature[];
  inventory: InventoryItem[];
  speciesId: string;
  careerId: string;
  /** The starter pack, tool and fixed kit the career gives */
  gear: CareerGear;
  /** The armour worn (chosen, or fixed by the career), with what it does */
  armour: { id: string; name: string; protection: number; evasion: number; /** Comes with the career, so it can't be taken off */ fixed: boolean } | null;
  /** A shield carried as well as armour. Its armour score adds to the armour slots. */
  shield: { id: string; name: string; protection: number; evasion: number } | null;
  credits: number;
  notes: string;
  /** Ids of the conditions the Hero has right now */
  conditions: string[];
  /** What the Hero is immune to or resists, read from their abilities ("immune to poison and disease") */
  immunities: string[];
  resistances: string[];
  /** Advantage and Disadvantage on skills and saving rolls, with the abilities they come from */
  rollMods: RollModMap;
  resources: SheetResource[];
  abilities: SheetAbility[];
  /** What abilities add to Evasion and the thresholds; rows with a state count only while that state is on (see withStates) */
  effects: EffectRow[];
  used: Record<string, number>;
}

/** Standard movement is Far to Close, around 9m; a few species differ */
const SPEED: Record<string, { metres: number; note: string }> = {
  vintian: { metres: 4.5, note: "Half standard speed" },
  anzellan: { metres: 7.5, note: "Standard to Close" },
};

export function refreshOf(text: string): Refresh | undefined {
  const m = text.match(/\b(?:once|(?:\d+|one|two|three) times?)\s+per\s+(short rest|full rest|rest|session|encounter|scene)\b/i) ?? text.match(/\bper\s+(short rest|full rest)\b/i);
  if (!m) return undefined;
  const w = m[1].toLowerCase();
  return w === "short rest" ? "short" : w === "full rest" ? "full" : (w as Refresh);
}

const COUNT_WORDS: Record<string, number> = { once: 1, one: 1, twice: 2, two: 2, three: 3, four: 4, five: 5 };

/** How many uses the wording gives between resets: "Once per full rest" is 1, "twice per short rest" or "three times per session" more */
export function usesOf(text: string): number {
  const m = text.match(/\b(once|twice|one|two|three|four|five|\d+)(?:\s+times?)?\s+per\s+(?:short rest|full rest|rest|session|encounter|scene)\b/i);
  if (!m) return 1;
  const n = COUNT_WORDS[m[1].toLowerCase()] ?? Number(m[1]);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : 1;
}

/** The career's gear, less any starter-pack items the Hero has set aside (play.droppedPack) */
function carriedGear(hero: Hero) {
  const gear = careerGear(hero.career.id);
  const dropped = new Set((hero.play?.droppedPack ?? []).map((n) => n.trim().toLowerCase()));
  if (!gear.pack || dropped.size === 0) return gear;
  return { ...gear, pack: { ...gear.pack, items: gear.pack.items.filter((i) => !dropped.has(i.name.toLowerCase())) } };
}

const LANGUAGE_ANSWER = /\.language(-\d+)?$|\.languages$/;
const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];

/** What the Hero speaks and understands: their species' languages, then any chosen in the builder */
export function languagesOf(hero: Hero): { speaks: string[]; understands: string[] } {
  const sp = speciesOf(hero.species);
  const base = isHalfHuman(hero.species) ? halfLanguages(hero.species) : (sp && SPECIES_LANGUAGES[sp.name]) || { speaks: [] as string[], understands: [] as string[] };
  const chosen = Object.entries(hero.choices)
    .filter(([k]) => LANGUAGE_ANSWER.test(k))
    .flatMap(([, v]) => (Array.isArray(v) ? v : [v]))
    .filter((v): v is string => typeof v === "string");
  const anc = ancestryOf(hero);
  const fromOrigins = [anc.primary, anc.other].flatMap((o) => (o && ORIGIN_LANGUAGES[o.id] ? [ORIGIN_LANGUAGES[o.id]] : []));
  return { speaks: uniq([...base.speaks, ...fromOrigins, ...chosen]), understands: uniq(base.understands ?? []) };
}

/** Phrases like "immune to poison and disease" or "resistance to CLD damage" lifted from ability text */
export function protectionsOf(abilities: readonly { text: string }[]): { immunities: string[]; resistances: string[] } {
  const grab = (re: RegExp) => uniq(abilities.flatMap((a) => [...a.text.matchAll(re)].map((m) => m[1].replace(/\s+/g, " ").replace(/^the\s+/i, "").trim())));
  return {
    immunities: grab(/\bimmune to ([^.;,]+?)(?=\s+(?:and|but|while|when|you)\b|[.;,]|$)/gi).concat(grab(/\bimmune to [^.;,]+? and ([^.;,]+?)(?=[.;,]|$)/gi)),
    resistances: grab(/\bresist(?:ance|ant)? to ([^.;,]+?)(?=[.;,]|$)/gi),
  };
}

/** An unarmed attack the species gives ("Tusks ... 1d6 PHY damage") sets the unarmed damage; otherwise it is 1 */
function unarmedDefault(abilities: SheetAbility[]): { damage: string; from?: string } {
  for (const a of abilities) {
    const m = a.text.match(/unarmed attack[^.]*?(\d+d\d+)/i);
    if (m && parseDamage(m[1])) return { damage: m[1], from: a.name };
  }
  return { damage: "1" };
}

/**
 * Unarmed attack changes a feature gives: Shon-Ju (Guardian) uses Faith, the Devout trait, and the Devout die for damage;
 * Living Weapon (Striker) uses Force and deals 1d6 + the Force modifier.
 */
function unarmedFeature(abilities: readonly SheetAbility[], resources: readonly SheetResource[], traits: Record<Trait, number>): { trait: Trait; damage: string; note?: string } | null {
  const has = (name: string) => abilities.some((a) => a.name === name);
  if (has("Shon-Ju")) {
    const die = resources.find((r) => r.name === "Devout Die");
    return { trait: "FOR", damage: `${Math.max(1, die?.count ?? 1)}d4`, note: "Shon-Ju: Faith and the Devout die" };
  }
  if (has("Living Weapon")) {
    const f = traits.FOR;
    return { trait: "FOR", damage: f ? `1d6${f > 0 ? "+" : "-"}${Math.abs(f)}` : "1d6", note: "Living Weapon" };
  }
  return null;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** A skill at Mastery always has Advantage: its row shows the A marker and a roll on it starts with one Advantage die */
export function withMastery(mods: RollModMap, skills: { skill: string; step: number }[]): RollModMap {
  const out: RollModMap = { skills: { ...mods.skills }, saves: mods.saves };
  for (const s of skills) {
    if (s.step !== 4) continue;
    const cur = out.skills[s.skill] ?? { advantage: [], disadvantage: [], effects: [] };
    out.skills[s.skill] = {
      ...cur,
      advantage: cur.advantage.includes("Mastery") ? cur.advantage : [...cur.advantage, "Mastery"],
      effects: [...cur.effects, { kind: "advantage", source: "Mastery", text: "You always have Advantage on this roll.", conditional: false }],
    };
  }
  return out;
}

/** Adds the plain notes (rerolls and the like) to the skill and saving roll lists. They never touch the Advantage or Disadvantage lists. */
function withNotes(mods: RollModMap, notes: ReturnType<typeof noteRows>): RollModMap {
  for (const n of notes) {
    const [where, key] = [n.target.slice(0, n.target.indexOf(".")), n.target.slice(n.target.indexOf(".") + 1)];
    const slot = where === "skill" ? (mods.skills[key] ??= { advantage: [], disadvantage: [], effects: [] }) : (mods.saves[key as Trait] ??= { advantage: [], disadvantage: [], effects: [] });
    if (!slot.effects.some((e) => e.kind === "note" && e.source === n.source)) slot.effects.push({ kind: "note", source: n.source, text: n.text, conditional: false });
  }
  return mods;
}

export function buildSheet(hero: Hero, cards: readonly Card[] = []): Sheet {
  const d = computeHero(hero);
  const base = SPEED[otherHalfOf(hero.species)?.id ?? hero.species.id] ?? { metres: 9, note: "Far to Close" };
  const speed = { ...base, squares: Math.round(base.metres / 1.5) };
  const mod = (t: Trait) => d.traits[t];

  const abilities: SheetAbility[] = [];
  const seen = new Set<string>();
  const add = (source: string, name: string, text: string) => {
    const k = `${slug(source)}:${slug(name)}`;
    if (seen.has(k)) return;
    seen.add(k);
    abilities.push({ key: k, name, source, text, kind: abilityKind(name, text), per: refreshOf(text), uses: refreshOf(text) ? usesOf(text) : undefined });
  };
  for (const f of speciesFeaturesOf(hero.species)) add("Species", f.name, f.text);
  for (const f of ORIGIN_FEATURES[hero.origin.id] ?? []) add("Origin", f.name, f.text);
  for (const f of CAREER_FEATURES[hero.career.id] ?? []) add("Career", f.name, f.text);
  for (const p of d.paths) {
    const def = PATH_BY_ID[p.pathId];
    for (const a of p.archetypes) {
      const archName = def?.archetypes.find((x) => x.id === a.archetypeId)?.name ?? a.archetypeId;
      for (const f of ARCHETYPE_FEATURES[archetypeKey(p.pathId, a.archetypeId)] ?? []) {
        if (a.level >= f.level) add(`${def?.name}, ${archName}`, f.name, f.text);
      }
    }
  }

  // Cards chosen at level-up, grouped with everything else by how they are used
  for (const e of hero.levelLog) {
    const card = e.cardId ? cards.find((c) => c.id === e.cardId) : undefined;
    if (!card) continue;
    const k = `card:${card.id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const kind = abilityKind(card.name, card.content);
    abilities.push({
      key: k,
      name: card.name,
      source: `Card, tier ${card.tier}${card.archetype ? `, ${card.archetype}` : ""}`,
      text: card.content,
      cost: card.willpowerCostText || undefined,
      kind: kind === "passive" && card.actionRoll === "Yes" ? "move" : kind,
      per: refreshOf(card.content),
      uses: refreshOf(card.content) ? usesOf(card.content) : undefined,
    });
  }

  // The Basic power bundles come with your tradition, one ability per power; chosen Tier 0 powers sit beside them
  const basicIds: Record<string, string> = { force: "force-casting.none.basic-force-powers", magick: "magick-casting.none.basic-magick-powers", tech: "tech-casting.none.basic-tech-powers" };
  for (const t of d.powers.traditions) {
    const bundle = cards.find((c) => c.id === basicIds[t]);
    if (!bundle) continue;
    for (const line of bundle.content.split("\n")) {
      const m = line.match(/^([^:]{2,40}):\s*(.+)$/);
      if (!m) continue;
      const k = `card:${bundle.id}:${slug(m[1])}`;
      if (seen.has(k)) continue;
      seen.add(k);
      abilities.push({ key: k, name: m[1].trim(), source: bundle.name, text: m[2].trim(), kind: abilityKind(m[1], m[2]), per: refreshOf(m[2]), uses: refreshOf(m[2]) ? usesOf(m[2]) : undefined });
    }
  }
  const tier0 = hero.choices[TIER0_KEY];
  for (const id of Array.isArray(tier0) ? tier0 : []) {
    const card = cards.find((c) => c.id === id);
    if (!card || seen.has(`card:${card.id}`)) continue;
    seen.add(`card:${card.id}`);
    const kind = abilityKind(card.name, card.content);
    abilities.push({ key: `card:${card.id}`, name: card.name, source: "Tier 0 Force power", text: card.content, cost: card.willpowerCostText || undefined, kind: kind === "passive" && card.actionRoll === "Yes" ? "move" : kind, per: refreshOf(card.content), uses: refreshOf(card.content) ? usesOf(card.content) : undefined });
  }

  const resources: SheetResource[] = d.resources.map((r) => ({
    key: `res:${r.pathId}`,
    name: r.name,
    label: r.text,
    count: r.count,
    spendable: r.kind === "fury" || r.kind === "assess",
    refresh: r.kind === "assess" ? "short" : r.kind === "fury" ? "full" : undefined,
    note: r.kind === "fury" ? `+${r.extra} damage when you use it` : undefined,
  }));

  // A feature that says its uses are "listed in the Fury section" shares that resource's count and reset
  for (const a of abilities) {
    const m = a.text.match(/number of times[^.]*\blisted in the (\w+) section/i);
    const r = m && resources.find((x) => x.spendable && x.name.toLowerCase() === m[1].toLowerCase());
    if (!r) continue;
    a.resourceKey = r.key;
    a.uses = r.count;
    a.per = r.refresh;
    a.text = a.text.replace(/\s*You may use this feature a number of times[^.]*\blisted in the \w+ section\.?/i, "").trim();
  }

  // What abilities add to Evasion and the thresholds: the always-on rows are in the numbers, the rest wait for their state
  const effects = effectRows(hero, abilities, d.traits);
  const always = (t: EffectRow["target"]) => effects.filter((r) => r.target === t && !r.state);
  const sum = (rows: EffectRow[]) => rows.reduce((n, r) => n + r.amount, 0);
  const ledgerOf = (rows: EffectRow[]) => rows.map((r) => ({ source: r.source, amount: r.amount, level: 1 }));
  const major = d.thresholds.major + sum(always("threshold.major"));

  return {
    name: hero.identity.name,
    portrait: /^\/portraits\/[a-z0-9-]+\.(png|jpe?g|webp)$/.test(hero.identity.portrait ?? "") ? hero.identity.portrait : undefined,
    level: d.characterLevel,
    complete: d.issues.length === 0,
    issues: d.issues.map((i) => i.message),
    traits: TRAITS.map((trait) => ({ trait, modifier: mod(trait) })),
    saves: d.saves,
    skills: SKILLS.map(({ name }) => d.skills.find((s) => s.skill === name)!).map((s) => ({ skill: s.skill, trait: s.trait, modifier: s.modifier, step: s.step, sources: s.sources })),
    proficiencyBonus: d.proficiencyBonus,
    evasion: d.evasion + sum(always("evasion")),
    speed,
    casting: d.casting.map((c) => ({ kind: c.kind, modifier: c.modifier })),
    languages: [...languagesOf(hero).speaks, ...languagesOf(hero).understands.map((l) => `${l} (understands)`)].join(", ") || hero.identity.languages,
    thresholds: { minor: d.thresholds.minor + sum(always("threshold.minor")), major, severe: major * 2, massive: major * 4 },
    ledgers: { traits: d.traitLedger, minor: [...d.thresholdLedger.minor, ...ledgerOf(always("threshold.minor"))], major: [...d.thresholdLedger.major, ...ledgerOf(always("threshold.major"))], evasion: [...d.evasionLedger, ...ledgerOf(always("evasion"))], proficiency: d.proficiencyLedger },
    progress: hero.levelLog.map((e) => {
      const options = progressionFor(e.pathId);
      const path = PATH_BY_ID[e.pathId]?.name ?? e.pathId;
      return {
        level: e.characterLevel,
        path,
        picks: e.picks.map((p) => {
          const label = options.find((o) => o.id === p.optionId)?.label ?? p.optionId;
          return p.trait ? `${label}: ${p.trait}` : p.skill ? `${label}: ${p.skill}` : label;
        }),
      };
    }),
    proficiencies: {
      weapons: d.weaponProficiencies,
      tools: [CAREER_BY_ID[hero.career.id]?.tool].filter((t): t is string => !!t),
      ...languagesOf(hero),
      other: hero.identity.languages.trim(),
    },
    loadout: LOADOUT_SLOTS.map((slot, i) => {
      const saved = hero.play?.loadout?.[i];
      const card = saved ? weaponById(saved.id) : undefined;
      // A weapon from the item list becomes proficient when the Hero gains the proficiency; a player's own tick is kept
      if (saved && card && weaponLevel(saved) < 2 && isProficient(card, d.weaponProficiencies)) return { ...saved, proficient: true, level: 2 };
      if (i === 0) {
        // Features that change the unarmed attack (Shon-Ju, Living Weapon) apply while the player hasn't edited it
        const untouched = !saved || (saved.id === "slot0" && saved.name === "Unarmed" && saved.trait === "STR" && ["", "1"].includes(saved.damage));
        const own = untouched ? unarmedFeature(abilities, resources, d.traits) : null;
        if (own) return { ...(saved ?? { id: "slot0", name: "Unarmed", kind: "Close, PHY", proficient: true }), ...own };
      }
      if (saved) return saved;
      const standard = i === 0 ? unarmedDefault(abilities) : null;
      return { id: `slot${i}`, name: i === 0 ? "Unarmed" : "", kind: i === 0 ? "Close, PHY" : "", trait: "STR" as Trait, proficient: true, damage: standard?.damage ?? "", ...(standard?.from ? { note: standard.from } : {}) };
    }),
    inventory: hero.play?.inventory ?? [],
    weaponLevels: hero.play?.weaponLevels ?? {},
    pathFeatures: pathDieFeatures(hero, abilities),
    speciesId: hero.species.id,
    careerId: hero.career.id,
    gear: carriedGear(hero),
    armour: (() => {
      const a = equippedArmour(hero);
      return a ? { id: a.id, name: a.name, protection: a.protection, evasion: a.evasion, fixed: !chosenGear(hero.equipment).armour } : null;
    })(),
    shield: (() => {
      const a = equippedShield(hero);
      return a ? { id: a.id, name: a.name, protection: a.protection, evasion: a.evasion } : null;
    })(),
    credits: hero.play?.credits ?? 0,
    notes: hero.play?.notes ?? "",
    conditions: hero.play?.conditions ?? [],
    ...protectionsOf(abilities),
    // Worn armour can carry a roll effect too (the Hooded Jedi Mantle: Advantage on Stealth rolls)
    rollMods: withMastery(withNotes(rollModifiers([...abilities, ...(equippedArmour(hero)?.description ? [{ name: equippedArmour(hero)!.name, text: equippedArmour(hero)!.description }] : [])]), noteRows(hero, abilities)), d.skills),
    resources,
    abilities,
    effects,
    used: hero.play?.used ?? {},
  };
}

/** Which keys a rest clears: a short rest clears short-rest and per-encounter or scene uses, a full rest also clears full-rest ones */
export function keysToClear(sheet: Sheet, rest: "short" | "full"): string[] {
  const clears = (r?: Refresh) => (r === "short" || r === "rest" || r === "encounter" || r === "scene") || (rest === "full" && r === "full");
  return [
    ...sheet.abilities.filter((a) => clears(a.per)).map((a) => `ability:${a.key}`),
    ...sheet.resources.filter((r) => r.spendable && clears(r.refresh)).map((r) => r.key),
  ];
}
