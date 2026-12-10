import source from "../../../content/items/items.json";

/**
 * Weapons, armour and tools as the item cards write them (content/items/items.json, taken from the Figma page
 * "Beta cards (Current)"). The builder and the sheet read stats from here, never from typed-in text.
 */
export type ItemTier = 0 | 1 | 2 | 3 | "Mythical";

export interface WeaponItem {
  id: string;
  name: string;
  tier: ItemTier;
  /** "Standard Blaster", "Advanced Kyber Weapon" and so on: the card's type line */
  type: string;
  description: string;
  /** Melee, Ranged, or Dynamic (melee or thrown) */
  range: "Melee" | "Ranged" | "Dynamic";
  trait: "STR" | "AGI" | "INT" | "FOR";
  burden: "One-handed" | "Two-handed" | "Versatile";
  distance: "Close" | "Near" | "Far" | "Distant";
  /** Dice and flat bonus, e.g. "1d10+4" */
  damage: string;
  damageType: string;
  properties: string[];
}

export interface ArmourItem {
  id: string;
  name: string;
  tier: ItemTier;
  description: string;
  /** The armour score on the card (0 for robes) */
  protection: number;
  /** Evasion change read from the card's wording ("Flexible: +1 to Evasion") */
  evasion: number;
  effectiveAgainst: string[];
  /** A shield adds to the armour worn rather than replacing it */
  shield?: boolean;
}

export interface ToolItem {
  id: string;
  name: string;
  description: string;
}

export const WEAPONS = source.weapons as unknown as WeaponItem[];
export const ARMOUR = source.armour as unknown as ArmourItem[];
export const TOOLS = source.tools as unknown as ToolItem[];

export const weaponById = (id: string) => WEAPONS.find((w) => w.id === id);
export const armourById = (id: string) => ARMOUR.find((a) => a.id === id);
export const toolById = (id: string) => TOOLS.find((t) => t.id === id);

const plain = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim();
/** Tools are named in careers as "Thieves’ tools"; find the card whichever apostrophe is used */
export const toolByName = (name: string) => TOOLS.find((t) => plain(t.name) === plain(name));

/** An item is within reach when its tier is no higher than the Hero's tier. Mythical items are never picked at creation or level-up. */
export const withinTier = (item: { tier: ItemTier }, heroTier: 0 | 1 | 2 | 3) => item.tier !== "Mythical" && item.tier <= heroTier;
export const tierLabel = (t: ItemTier) => (t === "Mythical" ? "Mythical" : `Tier ${t}`);

/** A weapon is a kyber weapon, a blaster, a slugthrower or a physical weapon, by its type line */
export type WeaponFamily = "kyber" | "blaster" | "slugthrower" | "physical";
export const weaponFamily = (w: WeaponItem): WeaponFamily => (/Kyber/.test(w.type) ? "kyber" : /Blaster/.test(w.type) ? "blaster" : /Slugthrower/.test(w.type) ? "slugthrower" : "physical");
export const isStandard = (w: WeaponItem) => /^Standard/.test(w.type);
/** Pistols are the one-handed ranged blasters */
export const isPistol = (w: WeaponItem) => weaponFamily(w) === "blaster" && w.range === "Ranged" && w.burden === "One-handed";
