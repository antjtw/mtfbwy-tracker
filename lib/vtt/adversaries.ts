/**
 * Adversary and environment stat blocks, and the encounter budget.
 * The numbers follow the designer's rulings: Difficulty is 12 + tier proficiency (R-02), adversaries have no trait scores (R-16),
 * no Minor threshold (R-07), and every printed value is final so nobody does sums at the table (R-18).
 * Items the rules log marks as proposed are defaults the Games Master can overwrite on any sheet.
 */

export const TIERS = [
  { tier: 0, label: "Tier 0", levels: "Level 1", prof: 2 },
  { tier: 1, label: "Tier 1", levels: "Levels 2 to 4", prof: 4 },
  { tier: 2, label: "Tier 2", levels: "Levels 5 to 8", prof: 6 },
  { tier: 3, label: "Tier 3", levels: "Levels 9 to 12", prof: 8 },
] as const;

export const FEATURE_CATEGORIES = ["Passive", "Manoeuvre", "Move", "Ritual", "Trigger move", "Despair Feature"] as const;
export type FeatureCategory = (typeof FEATURE_CATEGORIES)[number];

export interface AdversaryType {
  key: string;
  label: string;
  /** Battle Points. A Minion costs 1 for a group the size of the party; every other type costs this per adversary (a Squad per unit). */
  bp: number;
  role: string;
  /** HP slots at Tier 0 (a Minion has one per body) */
  hp: number;
  /** Added to the Major threshold */
  thresholdAdj: number;
  triggerPool: number;
  /** The rules log marks this cost or default as proposed */
  proposed?: boolean;
}

export const ADVERSARY_TYPES: AdversaryType[] = [
  { key: "minion", label: "Minion", bp: 1, role: "Pressure through numbers", hp: 1, thresholdAdj: -2, triggerPool: 0 },
  { key: "influencer", label: "Influencer", bp: 1, role: "Authority, leverage, manipulation", hp: 3, thresholdAdj: -1, triggerPool: 2 },
  { key: "support", label: "Support", bp: 1, role: "Buffs allies, disrupts Heroes, controls space", hp: 3, thresholdAdj: -1, triggerPool: 2 },
  { key: "standard", label: "Standard", bp: 2, role: "The backbone of most fights", hp: 5, thresholdAdj: 0, triggerPool: 3 },
  { key: "skirmisher", label: "Skirmisher", bp: 2, role: "Mobile, exploits openings", hp: 5, thresholdAdj: 0, triggerPool: 3 },
  { key: "marksman", label: "Marksman", bp: 2, role: "Ranged damage that depends on position", hp: 5, thresholdAdj: 0, triggerPool: 3 },
  { key: "specialist", label: "Specialist", bp: 2, role: "Defined by a toolset", hp: 5, thresholdAdj: 0, triggerPool: 3 },
  { key: "squad", label: "Squad", bp: 2, role: "Identical adversaries acting as one unit", hp: 7, thresholdAdj: 0, triggerPool: 3 },
  { key: "adept", label: "Adept", bp: 2, role: "Force, Magick or Tech caster", hp: 5, thresholdAdj: 0, triggerPool: 3, proposed: true },
  { key: "commander", label: "Commander", bp: 3, role: "Orders, repositioning, reinforcements", hp: 7, thresholdAdj: 0, triggerPool: 4 },
  { key: "enforcer", label: "Enforcer", bp: 4, role: "Tough frontliner", hp: 9, thresholdAdj: 2, triggerPool: 4 },
  { key: "nemesis", label: "Nemesis", bp: 5, role: "Carries the encounter on its own", hp: 12, thresholdAdj: 2, triggerPool: 6 },
];

export const typeDef = (key: string | null | undefined) => ADVERSARY_TYPES.find((t) => t.key === key);
export const isAdversaryType = (v: unknown): v is string => typeof v === "string" && ADVERSARY_TYPES.some((t) => t.key === v);

export interface Weapon {
  name: string;
  /** Final attack bonus against Hero Evasion */
  attack: number;
  /** Final damage, such as "2d8+4" */
  damage: string;
  /** A damage type, such as PHY or FIR */
  damageType: string;
  range: string;
  /** The item card's properties, such as "Reload 2, Powercell". Empty for a weapon built from scratch. */
  properties: string;
  /** The item card it was taken from (content/items), or empty when the Games Master built it */
  itemId: string;
}

export interface Tool {
  name: string;
  /** What it changes, as a final number, such as "Difficulty 20 to undo its slicing" */
  effect: string;
  /** The item card it was taken from, or empty when the Games Master wrote it */
  itemId: string;
}

export interface Feature {
  name: string;
  category: FeatureCategory;
  /** What it costs, such as "1 Despair"; empty when free */
  cost: string;
  text: string;
}

export interface Sheet {
  description: string;
  goal: string;
  method: string;
  anchor: string;
  attitude: string;
  /** Adversaries only */
  type: string;
  tier: number;
  difficulty: number;
  /** For example "Mental 20", when the fiction splits */
  extraDifficulties: string;
  major: number;
  severe: number;
  massive: number;
  hp: number;
  triggerPool: number;
  weapons: Weapon[];
  tools: Tool[];
  features: Feature[];
  /** Freely available, hidden, additional */
  info: string;
}

export interface Suggested {
  difficulty: number;
  attack: number;
  major: number;
  severe: number;
  massive: number;
  hp: number;
  triggerPool: number;
}

const tierDef = (tier: number) => TIERS[Math.min(3, Math.max(0, Math.round(tier)))] ?? TIERS[0];

/** The printed numbers for a type and tier. A starting point: the Games Master can change any of them. */
export function suggest(type: string, tier: number): Suggested {
  const t = typeDef(type) ?? ADVERSARY_TYPES[3];
  const { prof, tier: n } = tierDef(tier);
  const major = Math.max(3, 3 + prof + t.thresholdAdj);
  return {
    difficulty: 12 + prof,
    attack: prof,
    major,
    severe: major * 2,
    massive: major * 4,
    // A Minion is one slot per body at every tier; the rest gain one per tier above 0
    hp: t.key === "minion" ? 1 : t.hp + n,
    triggerPool: t.triggerPool,
  };
}

export const blankSheet = (type = "standard", tier = 1): Sheet => {
  const s = suggest(type, tier);
  return { description: "", goal: "", method: "", anchor: "", attitude: "", type, tier, difficulty: s.difficulty, extraDifficulties: "", major: s.major, severe: s.severe, massive: s.massive, hp: s.hp, triggerPool: s.triggerPool, weapons: [], tools: [], features: [], info: "" };
};

export const blankEnvironment = (): Sheet => ({ ...blankSheet("standard", 0), type: "", difficulty: 0, major: 0, severe: 0, massive: 0, hp: 0, triggerPool: 0 });

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v: unknown, min: number, max: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback);

/** Cleans anything that arrives from a form (or the database) into a sheet. Never throws. */
export function cleanSheet(kind: "adversary" | "environment", raw: unknown): Sheet {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const adv = kind === "adversary";
  const type = adv && isAdversaryType(r.type) ? r.type : adv ? "standard" : "";
  const tier = int(r.tier, 0, 3, adv ? 1 : 0);
  const s = adv ? suggest(type, tier) : null;
  const weapons: Weapon[] = (Array.isArray(r.weapons) ? r.weapons : []).slice(0, 12).flatMap((w) => {
    const o = (w && typeof w === "object" ? w : {}) as Record<string, unknown>;
    const name = text(o.name, 60);
    return name ? [{ name, attack: int(o.attack, -10, 40, 0), damage: text(o.damage, 24), damageType: text(o.damageType, 8).toUpperCase(), range: text(o.range, 24), properties: text(o.properties, 120), itemId: text(o.itemId, 80) }] : [];
  });
  // An older sheet kept its tools as one line of text; keep that as a single entry
  const rawTools = typeof r.tools === "string" ? (r.tools.trim() ? [{ name: r.tools, effect: "", itemId: "" }] : []) : Array.isArray(r.tools) ? r.tools : [];
  const tools: Tool[] = rawTools.slice(0, 8).flatMap((t) => {
    const o = (t && typeof t === "object" ? t : {}) as Record<string, unknown>;
    const name = text(o.name, 60);
    return name ? [{ name, effect: text(o.effect, 160), itemId: text(o.itemId, 80) }] : [];
  });
  const features: Feature[] = (Array.isArray(r.features) ? r.features : []).slice(0, 16).flatMap((f) => {
    const o = (f && typeof f === "object" ? f : {}) as Record<string, unknown>;
    const name = text(o.name, 60);
    const category = FEATURE_CATEGORIES.find((c) => c === o.category) ?? "Passive";
    return name ? [{ name, category, cost: text(o.cost, 40), text: text(o.text, 1200) }] : [];
  });
  return {
    description: text(r.description, 1500),
    goal: text(r.goal, 200),
    method: text(r.method, 200),
    anchor: text(r.anchor, 200),
    attitude: text(r.attitude, 200),
    type,
    tier,
    difficulty: adv ? int(r.difficulty, 1, 40, s!.difficulty) : 0,
    extraDifficulties: adv ? text(r.extraDifficulties, 60) : "",
    major: adv ? int(r.major, 1, 60, s!.major) : 0,
    severe: adv ? int(r.severe, 1, 120, s!.severe) : 0,
    massive: adv ? int(r.massive, 1, 240, s!.massive) : 0,
    hp: adv ? int(r.hp, 1, 40, s!.hp) : 0,
    triggerPool: adv ? int(r.triggerPool, 0, 12, s!.triggerPool) : 0,
    weapons: adv ? weapons : [],
    tools: adv ? tools : [],
    features,
    info: text(r.info, 1200),
  };
}

/** HP slots marked, as "marked/max" */
export const hpText = (marked: number, max: number) => `${Math.min(marked, max)}/${max}`;

/** A threshold hit lands on this many HP slots (no Minor threshold: any hit marks at least one) */
export const slotsMarked = (damage: number, s: Pick<Sheet, "major" | "severe" | "massive">) => (damage >= s.massive ? 4 : damage >= s.severe ? 3 : damage >= s.major ? 2 : 1);

export interface Placed {
  type: string;
  count: number;
}

export interface BudgetFlags {
  /** A quicker fight: -1 */
  quicker: boolean;
  /** Every adversary gets +1d4 damage (or a flat +2): -2 */
  extraDamage: boolean;
  /** Mostly from a lower tier: +1 */
  lowerTier: boolean;
  /** A longer or more dramatic fight: +2 */
  longer: boolean;
}

export interface Budget {
  budget: number;
  spent: number;
  /** What moved the budget, for showing the sums */
  adjustments: { label: string; value: number }[];
  state: "under" | "on" | "over";
  note: string;
}

const HEAVY = new Set(["enforcer", "squad", "commander", "nemesis"]);

/** Battle Points: 3 x Heroes + 2, adjusted, against what is placed. It only ever advises. */
export function encounterBudget(heroes: number, placed: Placed[], flags: Partial<BudgetFlags> = {}): Budget {
  const heroCount = Math.max(1, heroes);
  const adjustments: { label: string; value: number }[] = [];
  const add = (label: string, value: number) => adjustments.push({ label, value });
  const nemeses = placed.filter((p) => p.type === "nemesis").reduce((n, p) => n + p.count, 0);
  if (flags.quicker) add("A quicker fight", -1);
  if (nemeses >= 2) add("Two or more Nemeses", -2);
  if (flags.extraDamage) add("Extra damage on every adversary", -2);
  if (flags.lowerTier) add("Mostly from a lower tier", 1);
  if (placed.length > 0 && !placed.some((p) => HEAVY.has(p.type) && p.count > 0)) add("No Enforcer, Squad, Commander or Nemesis", 1);
  if (flags.longer) add("A longer or more dramatic fight", 2);
  const budget = 3 * heroCount + 2 + adjustments.reduce((n, a) => n + a.value, 0);
  const spent = placed.reduce((n, p) => {
    const t = typeDef(p.type);
    if (!t || p.count <= 0) return n;
    return n + (t.key === "minion" ? Math.ceil(p.count / heroCount) : t.bp * p.count);
  }, 0);
  const state = spent > budget ? "over" : spent < budget - 1 ? "under" : "on";
  const note =
    state === "over" ? `${spent - budget} Battle Point${spent - budget === 1 ? "" : "s"} over: a harder fight than the budget suggests.`
    : state === "under" ? `${budget - spent} Battle Point${budget - spent === 1 ? "" : "s"} spare: room for more, or a lighter fight.`
    : "About right for the party.";
  return { budget, spent, adjustments, state, note };
}
