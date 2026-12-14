import { ARMOUR, WEAPONS, isPistol, isStandard, weaponFamily, type ArmourItem, type WeaponItem } from "./itemSource";

/**
 * What each career lets a Hero choose to carry (the "Starting equipment" line of the career). One clause is a
 * description such as "any standard blaster"; a weapon is allowed when it fits any clause.
 */
export interface WeaponClause {
  /** Omitted means any weapon */
  family?: "kyber" | "blaster" | "slugthrower" | "physical";
  /** Any weapon except this family */
  except?: "kyber";
  /** Standard-grade only (not the Advanced line) */
  standard?: boolean;
  pistol?: boolean;
  melee?: boolean;
}

export interface EquipmentRule {
  /** null: this career picks no weapon */
  weapon: WeaponClause[] | null;
  /** "any": every armour; "light": the lighter armours; null: this career picks no armour */
  armour: "any" | "light" | null;
  /** The career may take a shield in place of armour (Gladiator), not as well as it */
  shield?: boolean;
  /** What the career text says, shown above the picker */
  text: string;
}

const ANY: WeaponClause = {};
/** "Any weapon" on a career other than the Jedi ones leaves out kyber weapons */
const ANY_NON_KYBER: WeaponClause = { except: "kyber" };

export const CAREER_EQUIPMENT: Record<string, EquipmentRule> = {
  "bounty-hunter": { weapon: [ANY_NON_KYBER], armour: "any", text: "Any weapon and armour" },
  "freedom-fighter": { weapon: [ANY_NON_KYBER], armour: "any", text: "Any weapon and armour" },
  "jedi-knight": { weapon: [{ family: "kyber" }], armour: null, text: "Any kyber weapon" },
  pilot: { weapon: [ANY_NON_KYBER], armour: "any", text: "Any weapon and armour" },
  scholar: { weapon: [ANY_NON_KYBER], armour: "any", text: "Any weapon and armour" },
  smuggler: { weapon: [ANY_NON_KYBER], armour: "any", text: "Any weapon and armour" },
  droidsmith: { weapon: [ANY_NON_KYBER], armour: "any", text: "Any weapon and armour" },
  "force-scholar": { weapon: [{ family: "blaster" }], armour: null, text: "Any blaster" },
  dj: { weapon: [{ family: "blaster", standard: true }], armour: null, text: "Any standard blaster" },
  "jedi-wayseeker": { weapon: [{ family: "kyber" }], armour: null, text: "Any kyber weapon" },
  "nihil-cloud": { weapon: [ANY_NON_KYBER], armour: "any", text: "Any weapon and armour" },
  gladiator: { weapon: [{ family: "physical", melee: true }], armour: "any", shield: true, text: "Any melee physical weapon, a shield or armour" },
  labourer: { weapon: [{ standard: true, except: "kyber" }], armour: null, text: "Any standard weapon" },
  meknek: { weapon: null, armour: "any", text: "Any armour" },
  outlaw: { weapon: [{ family: "blaster" }], armour: "light", text: "Any blaster, light armour" },
  criminal: { weapon: [{ family: "blaster", pistol: true }, { melee: true }], armour: null, text: "Any blaster pistol or melee weapon" },
  "treasure-hunter": { weapon: [{ family: "blaster", pistol: true }, { family: "physical" }], armour: "light", text: "Any blaster pistol or physical weapon, light armour" },
  ambassador: { weapon: [{ family: "blaster" }], armour: null, text: "Any blaster" },
  assassin: { weapon: [{ family: "physical" }], armour: "any", text: "Any physical weapon and armour" },
  "crime-lord": { weapon: [{ family: "blaster", standard: true }], armour: "any", text: "Any standard blaster, armour" },
  engineer: { weapon: [ANY_NON_KYBER], armour: "any", text: "Any weapon and armour" },
  "jedi-outcast": { weapon: [{ family: "kyber" }], armour: null, text: "Any kyber weapon" },
  pathfinder: { weapon: [ANY_NON_KYBER], armour: "any", text: "Any weapon and armour" },
  slicer: { weapon: [{ family: "blaster", standard: true }], armour: "any", text: "Any standard blaster, armour" },
  "pod-racer": { weapon: [{ family: "blaster", standard: true }], armour: null, text: "Any standard blaster" },
};

const fits = (w: WeaponItem, c: WeaponClause) =>
  (!c.family || weaponFamily(w) === c.family) && (!c.except || weaponFamily(w) !== c.except) && (!c.standard || isStandard(w)) && (!c.pistol || isPistol(w)) && (!c.melee || w.range !== "Ranged");

/** Light armour is the plastoid and synth-leather armours short of full or medium coverage, and the suits */
export const isLightArmour = (a: ArmourItem) => !/(Medium|Full) Coverage/i.test(a.name);

export function weaponsFor(careerId: string): WeaponItem[] {
  const rule = CAREER_EQUIPMENT[careerId];
  if (!rule?.weapon) return [];
  const clauses = rule.weapon;
  return WEAPONS.filter((w) => clauses.some((c) => fits(w, c)));
}

export function armourFor(careerId: string): ArmourItem[] {
  const rule = CAREER_EQUIPMENT[careerId];
  if (!rule?.armour) return [];
  const worn = ARMOUR.filter((a) => !a.shield);
  const list = rule.armour === "light" ? worn.filter(isLightArmour) : worn;
  return rule.shield ? [...list, ...ARMOUR.filter((a) => a.shield)] : list;
}
