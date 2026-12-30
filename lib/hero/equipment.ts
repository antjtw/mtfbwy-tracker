import { armourById, tierLabel, weaponById, withinTier, type ArmourItem, type ItemTier, type ToolItem, type WeaponItem, toolByName } from "./data/itemSource";
import { CAREER_EQUIPMENT, armourFor, weaponsFor, type EquipmentRule } from "./data/careerEquipment";
import { packFor, type StarterPack } from "./data/starterPacks";
import { CAREER_BY_ID } from "./data/careers";
import { isProficient } from "./proficiency";
import { tierOf } from "./tier";
import type { Hero, Weapon } from "./types";

/** Starting equipment follows the level a Hero starts at. Later gear comes from stores and the like, not as a gift. */
export const startingTier = (hero: Pick<Hero, "startingLevel">) => tierOf(hero.startingLevel);

/** Careers whose kit includes a set of armour that is always worn: it counts without being chosen */
export const FIXED_ARMOUR: Record<string, string> = {
  "jedi-knight": "jedi-robes",
  "jedi-wayseeker": "jedi-robes",
  "jedi-outcast": "travellers-robes",
  "force-scholar": "scholars-robes",
};

/**
 * What a Hero has chosen to wear, with shields kept apart from armour. A Hero saved before shields had their own place may have a
 * shield in armourId: that counts as their shield, not their armour.
 */
export function chosenGear(eq: Hero["equipment"]): { armour?: ArmourItem; shield?: ArmourItem } {
  const a = eq?.armourId ? armourById(eq.armourId) : undefined;
  const s = eq?.shieldId ? armourById(eq.shieldId) : undefined;
  return {
    armour: a && !a.shield ? a : undefined,
    shield: s?.shield ? s : a?.shield ? a : undefined,
  };
}

/** The armour a Hero wears: the one picked on the equipment page, else the career's fixed armour. Never a shield. */
export function equippedArmour(hero: Pick<Hero, "equipment" | "career">): ArmourItem | undefined {
  const picked = chosenGear(hero.equipment).armour;
  if (picked) return picked;
  const id = FIXED_ARMOUR[hero.career.id];
  return id ? armourById(id) : undefined;
}

/** The shield a Hero carries, if any */
export const equippedShield = (hero: Pick<Hero, "equipment">): ArmourItem | undefined => chosenGear(hero.equipment).shield;

/** Armour slots from what was chosen: the armour's score plus the shield's. Career-fixed armour has no score of its own to add. */
export function armourSlots(eq: Hero["equipment"]): number {
  const { armour, shield } = chosenGear(eq);
  return (armour?.protection ?? 0) + (shield?.protection ?? 0);
}

export function sanitizeEquipment(raw: unknown): Hero["equipment"] | null {
  if (raw === null || raw === undefined) return {};
  if (typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const out: NonNullable<Hero["equipment"]> = {};
  for (const k of ["weaponId", "armourId", "shieldId"] as const) {
    const v = r[k];
    if (v === undefined || v === null || v === "") continue;
    if (typeof v !== "string" || v.length > 80) return null;
    out[k] = v;
  }
  return out;
}

export interface EquipmentChoices {
  /** The Hero's tier: items above it are not yet available */
  tier: 0 | 1 | 2 | 3;
  rule: EquipmentRule;
  weapons: WeaponItem[];
  armour: ArmourItem[];
  /** How many more the career could pick from at a higher tier */
  lockedWeapons: number;
  lockedArmour: number;
}

export function equipmentChoices(careerId: string, tier: 0 | 1 | 2 | 3): EquipmentChoices | null {
  const rule = CAREER_EQUIPMENT[careerId];
  if (!rule) return null;
  const weapons = weaponsFor(careerId);
  const armour = armourFor(careerId);
  const byTier = (a: { tier: ItemTier }, b: { tier: ItemTier }) => Number(a.tier === "Mythical" ? 9 : a.tier) - Number(b.tier === "Mythical" ? 9 : b.tier);
  return {
    tier,
    rule,
    weapons: weapons.filter((w) => withinTier(w, tier)).sort((a, b) => byTier(a, b) || a.name.localeCompare(b.name)),
    armour: armour.filter((a) => withinTier(a, tier)).sort((a, b) => byTier(a, b) || a.name.localeCompare(b.name)),
    lockedWeapons: weapons.filter((w) => !withinTier(w, tier) && w.tier !== "Mythical").length,
    lockedArmour: armour.filter((a) => !withinTier(a, tier) && a.tier !== "Mythical").length,
  };
}

/** Why a choice can't be saved, or null when it is fine */
export function equipmentProblem(careerId: string, tier: 0 | 1 | 2 | 3, eq: NonNullable<Hero["equipment"]>): string | null {
  const choices = equipmentChoices(careerId, tier);
  if (!choices) return "Choose a career first";
  if (eq.weaponId) {
    const w = weaponById(eq.weaponId);
    if (!w) return "That weapon isn’t on the item list";
    if (!choices.weapons.some((x) => x.id === w.id)) return `${w.name} isn’t open to this career at ${tierLabel(tier)}`;
  }
  for (const id of [eq.armourId, eq.shieldId]) {
    if (!id) continue;
    const a = armourById(id);
    if (!a) return "That armour isn’t on the item list";
    if (!choices.armour.some((x) => x.id === a.id)) return `${a.name} isn’t open to this career at ${tierLabel(tier)}`;
  }
  if (eq.shieldId && !armourById(eq.shieldId)?.shield) return "That isn’t a shield";
  return null;
}

/** Keeps the picks that are still allowed at a tier: used when a Hero's starting level comes down */
export function fitEquipment(careerId: string, tier: 0 | 1 | 2 | 3, eq: Hero["equipment"]): Hero["equipment"] {
  if (!eq) return eq;
  const out: NonNullable<Hero["equipment"]> = {};
  if (eq.weaponId && !equipmentProblem(careerId, tier, { weaponId: eq.weaponId })) out.weaponId = eq.weaponId;
  if (eq.armourId && !equipmentProblem(careerId, tier, { armourId: eq.armourId })) out.armourId = eq.armourId;
  if (eq.shieldId && !equipmentProblem(careerId, tier, { shieldId: eq.shieldId })) out.shieldId = eq.shieldId;
  return out;
}

/** A catalogue weapon as it sits in a loadout slot */
export function weaponToLoadout(w: WeaponItem, proficiencies: readonly string[] = [], level?: 0 | 1 | 2 | 3 | 4): Weapon {
  const given = isProficient(w, proficiencies);
  const lv = level !== undefined ? Math.max(level, given ? 2 : 0) as 0 | 1 | 2 | 3 | 4 : undefined;
  return {
    id: w.id,
    name: w.name,
    kind: `${w.distance}, ${w.damageType}`,
    trait: w.trait,
    proficient: lv !== undefined ? lv >= 2 : given,
    ...(lv !== undefined ? { level: lv } : {}),
    damage: w.damage,
    note: [...w.properties, ...(w.tier === 0 ? [] : [tierLabel(w.tier)])].join(", "),
  };
}

export interface CareerGear {
  pack?: StarterPack;
  tool?: ToolItem;
  /** A tool the career names but leaves for the player to choose */
  toolText?: string;
  kit: string[];
}

/** What a career gives without a choice: its starter pack, tool and fixed kit */
export function careerGear(careerId: string): CareerGear {
  const c = CAREER_BY_ID[careerId];
  if (!c) return { kit: [] };
  const tool = toolByName(c.tool);
  return { pack: packFor(c.pack), tool, toolText: tool ? undefined : c.tool, kit: [...c.fixedKit] };
}
