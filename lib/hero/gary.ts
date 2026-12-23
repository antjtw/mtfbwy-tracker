import { emptyHero } from "./engine";
import type { Hero, LevelEntry } from "./types";

/** Gary Woodland at level 9 (build spec, Closed Beta v1.2): a Tiss'shar Everyman Wayfarer (Operative) and Labourer. Player: Jack. */
export function garyWoodland(): Hero {
  const h = emptyHero();
  h.species = { id: "tissshar" };
  h.origin = { id: "everyman" };
  h.path = { id: "wayfarer", archetypeId: "operative" };
  h.career = { id: "labourer" };
  h.traitArray = { STR: 1, AGI: 2, RES: 0, FOR: -1, INT: 1, PRE: 0 };
  h.identity = { ...h.identity, name: "Gary Woodland", portrait: "/portraits/gary-woodland.png" };
  h.choices = {
    "species:tissshar.skill": ["Negotiation"],
    "origin:everyman.any-trait": "AGI",
    "origin:everyman.skill": ["Stealth"],
    "path:wayfarer.skills": ["Skulduggery", "Deception"],
    "career:labourer.tool": "Mechanic’s tools",
  };
  const e = (characterLevel: number, cardId: string | undefined, ...picks: LevelEntry["picks"]): LevelEntry => ({ characterLevel, pathId: "wayfarer", archetypeId: "operative", ...(cardId ? { cardId } : {}), picks });
  h.equipment = { armourId: "legendary-combat-suit" };
  h.play = {
    used: {},
    credits: 0,
    loadout: [
      { id: "incinerator-rifle", name: "Incinerator Rifle", kind: "Far, FIR", trait: "AGI", proficient: true, damage: "1d10+6", note: "Tier 3, Advanced blaster, Two-handed, Reload 12, Powercell, Disintegrating: if an organic target drops to 0 HP slots, Difficulty 14 Resilience save or be disintegrated" },
      { id: "slot0", name: "Teeth and claws", kind: "Close, PHY", trait: "STR", proficient: true, damage: "1d6" },
      { id: "advanced-vibrodagger", name: "Advanced Vibrodagger", kind: "Close, PHY", trait: "AGI", proficient: false, damage: "1d6+6", note: "Tier 3, Dynamic, Light, Thrown, Piercing" },
    ],
    inventory: [
      { id: "incinerator-rifle", qty: 1, name: "Incinerator Rifle", note: "" },
      { id: "advanced-vibrodagger", qty: 1, name: "Advanced Vibrodagger", note: "Not proficient" },
      { id: "mechanics-tools", qty: 1, name: "Mechanic’s tools", note: "" },
      { id: "rations", qty: 1, name: "Rations", note: "" },
      { id: "healing-patches", qty: 1, name: "Healing patches", note: "" },
      { id: "communicator", qty: 1, name: "Communicator", note: "" },
      { id: "bedroll", qty: 1, name: "Bedroll", note: "" },
      { id: "glowrod", qty: 1, name: "Glowrod", note: "" },
      { id: "spare-parts-pouch", qty: 1, name: "Spare parts pouch", note: "" },
      { id: "slitherhorn", qty: 1, name: "Slitherhorn", note: "" },
    ],
  };
  h.levelLog = [
    e(2, "wayfarer.operative.feint", { optionId: "trait", trait: "AGI" }, { optionId: "trait", trait: "INT" }),
    e(3, "wayfarer.operative.vanish", { optionId: "hp_slot" }, { optionId: "wp_slot" }),
    e(4, "wayfarer.operative.sabotage-charges", { optionId: "major_threshold" }, { optionId: "minor_threshold" }),
    e(5, undefined, { optionId: "trait", trait: "AGI" }, { optionId: "trait", trait: "INT" }),
    e(6, "wayfarer.operative.opening", { optionId: "hp_slot" }, { optionId: "hp_slot" }),
    e(7, "wayfarer.none.light-on-your-feet", { optionId: "wp_slot" }, { optionId: "wp_slot" }),
    e(8, "wayfarer.none.steady-aim", { optionId: "major_threshold" }, { optionId: "major_threshold" }),
    e(9, undefined, { optionId: "trait", trait: "STR" }, { optionId: "major_threshold" }),
  ];
  return h;
}
