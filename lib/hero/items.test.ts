import { describe, expect, it } from "vitest";
import { ARMOUR, TOOLS, WEAPONS, armourById, toolByName, weaponById, withinTier } from "./data/itemSource";
import { CAREER_EQUIPMENT, armourFor, weaponsFor } from "./data/careerEquipment";
import { STARTER_PACKS, packFor } from "./data/starterPacks";
import { CAREERS } from "./data/careers";

describe("item catalogue", () => {
  it("holds every card from the item sheet with unique ids", () => {
    expect([WEAPONS.length, ARMOUR.length, TOOLS.length]).toEqual([73, 18, 13]);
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
    expect(armourFor("smuggler").length).toBe(ARMOUR.length);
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
