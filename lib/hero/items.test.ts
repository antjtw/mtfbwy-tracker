import { describe, expect, it } from "vitest";
import { ARMOUR, TOOLS, WEAPONS, armourById, toolByName, weaponById, withinTier } from "./data/itemSource";
import { CAREER_EQUIPMENT, armourFor, weaponsFor } from "./data/careerEquipment";
import { STARTER_PACKS, packFor } from "./data/starterPacks";
import { CAREERS } from "./data/careers";

describe("item catalogue", () => {
  it("holds every card from the item sheet with unique ids", () => {
    expect([WEAPONS.length, ARMOUR.length, TOOLS.length]).toEqual([73, 21, 13]);
    for (const list of [WEAPONS, ARMOUR, TOOLS]) expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
  });

  it("gives each weapon damage dice, a trait and a distance", () => {
    for (const w of WEAPONS) {
      expect(w.damage, w.name).toMatch(/^\d+d\d+(\+\d+)?$/);
      expect(["STR", "AGI", "INT", "FOR"], w.name).toContain(w.trait);
      expect(["Close", "Near", "Far", "Distant"], w.name).toContain(w.distance);
    }
    expect(weaponById("blaster-pistol")).toMatchObject({ tier: 0, damage: "1d6", trait: "AGI", properties: ["Reload 6", "Powercell"] });
  });

  it("keeps the two Improved Shotguns apart by tier", () => {
    expect(weaponById("improved-shotgun-t1")).toMatchObject({ tier: 1, trait: "AGI" });
    expect(weaponById("improved-shotgun-t2")).toMatchObject({ tier: 2, trait: "STR" });
  });

  it("reads Evasion from the armour wording", () => {
    expect(armourById("jedi-robes")).toMatchObject({ protection: 0, evasion: 2, tier: 1 });
    expect(armourById("full-coverage-plastoid-armour")).toMatchObject({ protection: 5, evasion: -2 });
    expect(armourById("synth-leather-armour")?.evasion).toBe(0);
    expect(armourById("low-coverage-plastoid-armour")?.evasion).toBe(1);
  });

  it("finds a tool whichever apostrophe a career uses", () => {
    expect(toolByName("Thieves' tools")?.id).toBe("thieves-tools");
    expect(toolByName("Thieves’ tools")?.id).toBe("thieves-tools");
  });

  it("limits items to the Hero's tier and never offers Mythical ones", () => {
    expect(withinTier({ tier: 0 }, 0)).toBe(true);
    expect(withinTier({ tier: 1 }, 0)).toBe(false);
    expect(withinTier({ tier: 3 }, 3)).toBe(true);
    expect(withinTier({ tier: "Mythical" }, 3)).toBe(false);
  });
});

describe("career equipment", () => {
  it("covers every career, with a pack and a tool that exist", () => {
    for (const c of CAREERS) {
      expect(CAREER_EQUIPMENT[c.id], c.id).toBeTruthy();
      expect(CAREER_EQUIPMENT[c.id].text, c.id).toBe(c.equipment);
      expect(packFor(c.pack), `${c.id} pack ${c.pack}`).toBeTruthy();
      if (c.id !== "labourer") expect(toolByName(c.tool), `${c.id} tool ${c.tool}`).toBeTruthy();
    }
  });

  it("offers every career something at Tier 0 to pick, where it picks anything", () => {
    for (const c of CAREERS) {
      const rule = CAREER_EQUIPMENT[c.id];
      if (rule.weapon) expect(weaponsFor(c.id).some((w) => withinTier(w, 0)), `${c.id} weapon`).toBe(true);
      if (rule.armour) expect(armourFor(c.id).some((a) => withinTier(a, 0)), `${c.id} armour`).toBe(true);
    }
  });

  it("filters by what the career text says", () => {
    expect(weaponsFor("jedi-knight").every((w) => /Kyber/.test(w.type))).toBe(true);
    expect(weaponsFor("dj").every((w) => /^Standard Blaster$/.test(w.type))).toBe(true);
    expect(weaponsFor("criminal").some((w) => w.id === "blaster-pistol")).toBe(true);
    expect(weaponsFor("criminal").some((w) => w.id === "a280-blaster-rifle")).toBe(false);
    expect(weaponsFor("gladiator").every((w) => w.range !== "Ranged" && !/Kyber/.test(w.type))).toBe(true);
    expect(weaponsFor("meknek")).toEqual([]);
    for (const id of ["bounty-hunter", "freedom-fighter", "pilot", "scholar", "smuggler", "droidsmith", "engineer", "pathfinder"]) {
      const list = weaponsFor(id);
      expect(list.some((w) => /Kyber/.test(w.type)), `${id} has no kyber weapons`).toBe(false);
      expect(list.length, id).toBe(WEAPONS.filter((w) => !/Kyber/.test(w.type)).length);
    }
    expect(armourFor("jedi-knight")).toEqual([]);
    expect(armourFor("outlaw").some((a) => /Full Coverage/.test(a.name))).toBe(false);
    expect(armourFor("smuggler").length).toBe(ARMOUR.length - 1);
    expect(armourFor("smuggler").some((a) => a.shield)).toBe(false);
    expect(armourFor("gladiator").some((a) => a.id === "shield")).toBe(true);
  });
});

describe("starter packs", () => {
  it("matches the rulebook's contents and storage", () => {
    expect(STARTER_PACKS).toHaveLength(6);
    const spacer = packFor("Spacer’s")!;
    expect(spacer.items.find((i) => i.name === "Power cells")?.qty).toBe(6);
    expect(spacer.storage).toEqual({ name: "Utility belt and satchel", capacity: 4 });
    expect(packFor("Advanced survival")?.storage.capacity).toBe(6);
    expect(packFor("Streetwise")?.items.map((i) => i.name)).toContain("Lockspike");
  });
});

import { computeHero, emptyHero, choiceKey, pathKey } from "./engine";
import { equipmentChoices, equipmentProblem, equippedArmour, sanitizeEquipment, weaponToLoadout, careerGear } from "./equipment";
import { buildSheet } from "./sheet";

function hero(career: string, equipment?: { weaponId?: string; armourId?: string }, levels = 0) {
  const h = emptyHero();
  h.species = { id: "wookiee" };
  h.origin = { id: "survivor" };
  h.choices = { [choiceKey("origin:survivor", "skill")]: "Insight", [choiceKey(pathKey("marauder"), "skills")]: ["Athletics", "Survival"] };
  h.path = { id: "marauder", archetypeId: "berserker" };
  h.career = { id: career };
  h.traitArray = { STR: 2, AGI: 0, RES: 1, FOR: 0, INT: 0, PRE: -1 };
  if (equipment) h.equipment = equipment;
  void levels;
  return h;
}

describe("equipment and Evasion", () => {
  it("adds the worn armour's Evasion and says where it came from", () => {
    const bare = computeHero(hero("smuggler"));
    const suit = computeHero(hero("smuggler", { armourId: "worn-combat-suit" }));
    const heavy = computeHero(hero("smuggler", { armourId: "full-coverage-plastoid-armour" }));
    expect(suit.evasion).toBe(bare.evasion + 1);
    expect(heavy.evasion).toBe(bare.evasion - 2);
    expect(suit.evasionLedger.at(-1)).toEqual({ source: "Worn Combat Suit", amount: 1, level: 1 });
    expect(bare.evasionLedger.some((r) => /armour|suit/i.test(r.source))).toBe(false);
  });

  it("counts Jedi robes for the Jedi careers without a pick", () => {
    expect(equippedArmour(hero("jedi-knight"))?.id).toBe("jedi-robes");
    expect(computeHero(hero("jedi-knight")).evasion).toBe(computeHero(hero("smuggler")).evasion + 2);
    expect(equippedArmour(hero("smuggler"))).toBeUndefined();
  });

  it("counts the robes that Force careers wear and a shield's armour", () => {
    expect(computeHero(hero("force-scholar")).evasion).toBe(computeHero(hero("smuggler")).evasion + 2);
    expect(computeHero(hero("jedi-outcast")).evasion).toBe(computeHero(hero("smuggler")).evasion + 1);
    expect(armourById("shield")).toMatchObject({ protection: 1, evasion: 0, shield: true });
    expect(equipmentProblem("gladiator", 0, { armourId: "shield" })).toBeNull();
    expect(equipmentProblem("smuggler", 0, { armourId: "shield" })).toMatch(/isn’t open/);
  });

  it("limits picks to the career and the Hero's tier", () => {
    const t0 = equipmentChoices("smuggler", 0)!;
    expect(t0.weapons.every((w) => w.tier === 0)).toBe(true);
    expect(t0.lockedWeapons).toBeGreaterThan(0);
    expect(equipmentChoices("smuggler", 1)!.weapons.some((w) => w.tier === 1)).toBe(true);
    expect(equipmentProblem("smuggler", 0, { weaponId: "blaster-pistol", armourId: "worn-combat-suit" })).toBeNull();
    expect(equipmentProblem("smuggler", 0, { weaponId: "dl-44-heavy-blaster-pistol" })).toMatch(/isn’t open/);
    expect(equipmentProblem("smuggler", 3, { weaponId: "lightsaber" })).toMatch(/isn’t open/);
    expect(equipmentProblem("jedi-knight", 0, { armourId: "synth-leather-armour" })).toMatch(/isn’t open/);
    expect(equipmentProblem("jedi-knight", 0, { weaponId: "lightsaber" })).toBeNull();
    expect(equipmentProblem("smuggler", 0, { weaponId: "not-a-weapon" })).toMatch(/isn’t on the item list/);
  });

  it("cleans what comes from the browser", () => {
    expect(sanitizeEquipment({ weaponId: "lightsaber", armourId: "", junk: 1 })).toEqual({ weaponId: "lightsaber" });
    expect(sanitizeEquipment({ weaponId: 4 })).toBeNull();
    expect(sanitizeEquipment("x")).toBeNull();
    expect(sanitizeEquipment(null)).toEqual({});
  });

  it("turns a weapon card into a loadout weapon", () => {
    expect(weaponToLoadout(weaponById("blaster-pistol")!)).toMatchObject({ name: "Blaster Pistol", kind: "Far, NRG", trait: "AGI", damage: "1d6", note: "Reload 6, Powercell" });
    expect(weaponToLoadout(weaponById("dl-44-heavy-blaster-pistol")!).note).toMatch(/Tier 2$/);
  });

  it("shows the career's gear on the sheet", () => {
    const s = buildSheet(hero("smuggler"));
    expect(s.gear.pack?.name).toBe("Spacer’s pack");
    expect(s.gear.tool?.name).toBe("Thieves’ tools");
    expect(s.gear.kit).toEqual(["Common clothes"]);
    expect(s.armour).toBeNull();
    expect(buildSheet(hero("jedi-knight")).armour).toMatchObject({ name: "Jedi Robes", evasion: 2 });
    expect(careerGear("labourer").toolText).toMatch(/toolkit/i);
  });
});

import { carrying, takesNoSlot } from "./carrying";

describe("carrying", () => {
  const smuggler = careerGear("smuggler");
  const pistol = weaponToLoadout(weaponById("blaster-pistol")!);
  const unarmed = { id: "slot0", name: "Unarmed", kind: "Close, PHY", trait: "STR" as const, proficient: true, damage: "1" };
  const none = { id: "slot2", name: "", kind: "", trait: "STR" as const, proficient: true, damage: "" };

  it("starts with 4 slots and adds the pack's storage", () => {
    const c = carrying("human", "smuggler", smuggler, [], [unarmed, none, none]);
    expect(c.capacity).toBe(11); // belts and pockets 4, utility belt and satchel 4, Smuggler's hidden compartments 3
    expect(c.used).toBe(8); // seven pack items (power cells take none) and Thieves' tools
    expect(c.over).toBe(0);
    expect(carrying("human", "pilot", careerGear("pilot"), [], [unarmed, none, none]).capacity).toBe(8);
  });

  it("counts a loadout weapon and anything stored, but not power cells or the unarmed attack", () => {
    const c = carrying("human", "smuggler", smuggler, [{ id: "a", name: "Spare power cells", qty: 3, note: "" }, { id: "b", name: "Datapad", qty: 1, note: "" }], [unarmed, { ...pistol }, none]);
    expect(c.used).toBe(10);
    expect(c.over).toBe(0);
    const full = carrying("human", "smuggler", smuggler, [{ id: "a", name: "Datapad", qty: 1, note: "" }, { id: "b", name: "Medpac", qty: 1, note: "" }, { id: "c", name: "Rope", qty: 1, note: "" }], [unarmed, { ...pistol }, { ...pistol, id: "x" }]);
    expect(full.used).toBe(13);
    expect(full.over).toBe(2);
    expect(takesNoSlot("Ammunition clips")).toBe(true);
    expect(takesNoSlot("Medpac")).toBe(false);
  });
});

import { applyEquipment, armourPatch } from "./applyEquipment";
import { sanitizeHero } from "./sanitize";
import { tasksFor } from "./overview";
import { characterFromHero } from "./toCharacter";
import { startingTier } from "./equipment";

describe("equipment in the builder", () => {
  it("follows the level a Hero starts at, not the level they reach", () => {
    const h = hero("smuggler");
    expect(startingTier(h)).toBe(0);
    h.levelLog = [{ characterLevel: 2, pathId: "marauder", archetypeId: "berserker", picks: [] }];
    expect(startingTier(h)).toBe(0); // levelling in play does not open more starting gear
    expect(startingTier({ startingLevel: 3 })).toBe(1);
  });

  it("is Not started until something is picked, then Complete, and never required", () => {
    const row = (eq?: { weaponId?: string; armourId?: string }) => tasksFor(hero("smuggler", eq)).find((t) => t.step === "equipment")!;
    expect(row()).toMatchObject({ state: "none", tag: "Not started", title: "Select equipment", titleIsLink: true });
    expect(row({ weaponId: "blaster-pistol", armourId: "worn-combat-suit" })).toMatchObject({ state: "done", tag: "Complete", summary: "Blaster Pistol, Worn Combat Suit" });
  });

  it("keeps only picks the career and starting tier allow when a Hero is saved", () => {
    const raw = { ...hero("smuggler"), identity: { name: "Kess", backstory: "", languages: "", notes: "" }, equipment: { weaponId: "dl-44-heavy-blaster-pistol", armourId: "worn-combat-suit" } };
    expect(sanitizeHero(raw)?.equipment).toEqual({ armourId: "worn-combat-suit" }); // the DL-44 is Tier 2
    expect(sanitizeHero({ ...raw, equipment: { weaponId: "blaster-pistol" } })?.equipment).toEqual({ weaponId: "blaster-pistol" });
    expect(sanitizeHero({ ...raw, equipment: undefined })?.equipment).toBeUndefined();
  });

  it("puts the weapon in the primary slot and sets armour slots on a new Hero", () => {
    const h = applyEquipment(hero("smuggler", { weaponId: "blaster-pistol", armourId: "worn-combat-suit" }));
    expect(h.play?.loadout?.[1]).toMatchObject({ name: "Blaster Pistol", damage: "1d6" });
    expect(h.play?.loadout?.[0].name).toBe("Unarmed");
    expect(characterFromHero(hero("smuggler", { armourId: "worn-combat-suit" }), "p", new Set(), 0).ar_max).toBe(3);
    expect(characterFromHero(hero("smuggler"), "p", new Set(), 0).ar_max).toBe(0);
  });

  it("only changes armour slots when the armour pick changes", () => {
    expect(armourPatch({ armourId: "worn-combat-suit" }, { armourId: "worn-combat-suit", weaponId: "dagger" })).toBeUndefined();
    expect(armourPatch(undefined, { armourId: "synth-leather-armour" })).toEqual({ ar_max: 3, ar_used: 0 });
    expect(armourPatch({ armourId: "synth-leather-armour" }, {})).toEqual({ ar_max: 0, ar_used: 0 });
  });
});

import { startingLevelProblems } from "./startingLevels";
import { fitEquipment } from "./equipment";

describe("starting above level 1", () => {
  const entry = { characterLevel: 2, pathId: "marauder", archetypeId: "berserker", picks: [{ optionId: "hp_slot" as const }, { optionId: "wp_slot" as const }] };
  const raw = (levelLog: unknown[]) => ({ ...hero("smuggler"), identity: { name: "Kess", backstory: "", languages: "", notes: "" }, levelLog });

  it("keeps the levels taken while building and starts the Hero at that level", () => {
    const h = sanitizeHero(raw([entry]))!;
    expect(h.levelLog).toHaveLength(1);
    expect(h.startingLevel).toBe(2);
    expect(sanitizeHero(raw([]))!.startingLevel).toBe(1);
  });

  it("opens Tier 1 equipment once a level is taken", () => {
    const h = sanitizeHero({ ...raw([entry]), equipment: { weaponId: "e-11-medium-blaster-rifle" } })!;
    expect(h.equipment).toEqual({ weaponId: "e-11-medium-blaster-rifle" });
    expect(sanitizeHero({ ...raw([]), equipment: { weaponId: "e-11-medium-blaster-rifle" } })!.equipment).toEqual({});
  });

  it("shows the progress row: Not started, then the level reached", () => {
    const row = (h: ReturnType<typeof hero>) => tasksFor(h).find((t) => t.step === "levels")!;
    expect(row(hero("smuggler"))).toMatchObject({ state: "none", tag: "Not started", titleIsLink: true, href: "/heroes/new/level-up", summary: "Begin your adventure at a higher level" });
    const h = sanitizeHero(raw([entry]))!;
    expect(row(h)).toMatchObject({ state: "done", summary: "Starting at level 2", linkText: "Take another level", titleIsLink: false });
    const broken = sanitizeHero(raw([{ ...entry, picks: [] }]))!;
    expect(row(broken)).toMatchObject({ state: "started", tag: "In progress" });
  });

  it("checks each level's picks, and trims equipment when the level comes down", () => {
    const h = sanitizeHero(raw([entry]))!;
    expect(Array.isArray(startingLevelProblems(h, []))).toBe(true);
    expect(fitEquipment("smuggler", 0, { weaponId: "e-11-medium-blaster-rifle", armourId: "worn-combat-suit" })).toEqual({ armourId: "worn-combat-suit" });
  });
});

import { isProficient } from "./proficiency";

describe("weapon proficiency", () => {
  const w = (id: string) => weaponById(id)!;
  const marauder = ["All physical weapons"];
  const guardian = ["Standard kyber weapons"];
  const gunner = ["Standard blasters, standard physical weapons"];

  it("reads the path's wording", () => {
    expect(isProficient(w("blaster-pistol"), gunner)).toBe(true);
    expect(isProficient(w("sword"), gunner)).toBe(true);
    expect(isProficient(w("a280-c-heavy-blaster-rifle"), gunner)).toBe(true); // standard blaster
    expect(isProficient(w("energy-bow"), gunner)).toBe(false); // advanced blaster
    expect(isProficient(w("lightsaber"), gunner)).toBe(false);
    expect(isProficient(w("electrostaff"), marauder)).toBe(true); // all physical weapons, advanced included
    expect(isProficient(w("blaster-pistol"), marauder)).toBe(false);
    expect(isProficient(w("lightsaber"), guardian)).toBe(true);
    expect(isProficient(w("double-bladed-lightsaber"), guardian)).toBe(false); // advanced kyber
  });

  it("handles melee-only, ichor and named proficiencies", () => {
    const sith = ["All kyber weapons, standard physical melee weapons"];
    expect(isProficient(w("double-bladed-lightsaber"), sith)).toBe(true);
    expect(isProficient(w("sword"), sith)).toBe(true);
    expect(isProficient(w("dagger"), sith)).toBe(true);
    expect(isProficient(w("slugthrower"), sith)).toBe(false);
    expect(isProficient(w("dathomiri-greatblade"), ["All ichor weapons"])).toBe(true);
    expect(isProficient(w("sword"), ["All ichor weapons"])).toBe(false);
    expect(isProficient(w("shock-whip"), ["Shock whip"])).toBe(true);
  });

  it("is set when the weapon is picked, and gained later when the Hero learns the proficiency", () => {
    expect(weaponToLoadout(w("blaster-pistol"), marauder).proficient).toBe(false);
    expect(weaponToLoadout(w("blaster-pistol"), gunner).proficient).toBe(true);
    const h = hero("smuggler", { weaponId: "blaster-pistol" });
    h.play = { used: {}, loadout: [{ id: "slot0", name: "Unarmed", kind: "", trait: "STR", proficient: true, damage: "1" }, { ...weaponToLoadout(w("blaster-pistol"), []) }, { id: "slot2", name: "", kind: "", trait: "STR", proficient: true, damage: "" }] };
    expect(buildSheet(h).loadout[1].proficient).toBe(false); // Marauder: physical only
  });
});

describe("progress row lock", () => {
  it("is locked until a path is chosen", () => {
    const h = emptyHero();
    const row = tasksFor(h).find((t) => t.step === "levels")!;
    expect(row).toMatchObject({ tag: "Locked", titleIsLink: false, summary: "Choose a path first" });
    expect(row.href).toBeUndefined();
  });
});
