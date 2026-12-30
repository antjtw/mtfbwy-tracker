import { describe, expect, it } from "vitest";
import { carriedEntries, entryTags, equipWeapon, removeFromSlot, swapWeapon, unequipWeapon } from "./inventoryItems";
import { levelOnEntry, sanitizeWeaponLevels, setWeaponLevel } from "./weaponLevels";
import { stepBonus, weaponLevel, weaponLevelName, TIER_NAMES } from "./weaponLevel";
import { attackModifier, sanitizeWeapon, weaponBonus } from "./playData";
import { sanitizeLoadout } from "./playData";
import type { InventoryItem, Weapon } from "./types";

const blank = (i: number): Weapon => ({ id: `slot${i}`, name: "", kind: "", trait: "STR", proficient: true, damage: "" });
const unarmed: Weapon = { id: "slot0", name: "Unarmed", kind: "Close, PHY", trait: "STR", proficient: true, damage: "1" };
const loadout0 = [unarmed, blank(1), blank(2)];
const inv = (name: string, id = "a"): InventoryItem[] => [{ id, qty: 1, name, note: "" }];
const profs = ["All kyber weapons"];
const entry = (items: InventoryItem[], levels = {}) => carriedEntries({ loadout: loadout0, armour: null, inventory: items, weaponProficiencies: profs, weaponLevels: levels }).find((e) => e.origin === "inventory")!;

describe("weapon levels", () => {
  it("names and numbers all five", () => {
    expect(TIER_NAMES.map((n, i) => [n, stepBonus(i, 4)])).toEqual([["Untrained", 0], ["Trained", 2], ["Proficient", 4], ["Expertise", 8], ["Mastery", 8]]);
    expect([0, 1, 2, 3, 4].map(weaponLevelName)).toEqual([null, "Trained", "Proficient", "Expertise", "Mastery"]);
  });
  it("half of +3 is +1", () => expect(stepBonus(1, 3)).toBe(1));
  it("adds the level to the roll to hit only", () => {
    const w: Weapon = { id: "x", name: "Blade", kind: "", trait: "AGI", proficient: true, level: 3, damage: "1d8+2" };
    expect(weaponBonus(w, 3)).toBe(6);
    expect(attackModifier(w, { STR: 0, AGI: 2, RES: 0, FOR: 0, INT: 0, PRE: 0 }, 3)).toBe(8);
  });
  it("rolls a weapon saved with no level as before", () => {
    expect(weaponLevel({ proficient: true })).toBe(2);
    expect(weaponLevel({ proficient: false })).toBe(0);
  });
  it("refuses a level outside 0 to 4 and accepts Mastery", () => {
    const w = { id: "x", name: "B", trait: "STR", damage: "1d6" };
    expect(sanitizeWeapon({ ...w, level: 5 })).toBeNull();
    expect(sanitizeWeapon({ ...w, level: -1 })).toBeNull();
    expect(sanitizeWeapon({ ...w, level: 1.5 })).toBeNull();
    expect(sanitizeWeapon({ ...w, level: 4 })).toMatchObject({ level: 4, proficient: true });
    expect(sanitizeLoadout([unarmed, { ...w, level: 9 }, blank(2)])).toBeNull();
  });
  it("accepts saved levels only for list weapons and whole numbers 0 to 4", () => {
    expect(sanitizeWeaponLevels({ lightsaber: 3 })).toEqual({ lightsaber: 3 });
    expect(sanitizeWeaponLevels({ "not-a-weapon": 3 })).toBeNull();
    expect(sanitizeWeaponLevels({ lightsaber: 5 })).toBeNull();
    expect(sanitizeWeaponLevels({ lightsaber: 2.5 })).toBeNull();
  });
});

describe("a weapon keeps its level when swapped", () => {
  const equipped = () => {
    const e = entry(inv("Lightsaber"));
    const r = equipWeapon(e, loadout0, inv("Lightsaber"), profs, {});
    if (!r.ok) throw new Error("equip");
    // Ticked up to Expertise by hand
    const up = setWeaponLevel(r.loadout, r.weaponLevels, 1, 3);
    return { loadout: up.loadout, levels: up.weaponLevels, inventory: r.inventory };
  };
  it("survives un-equipping and equipping again", () => {
    const s = equipped();
    expect(s.levels.lightsaber).toBe(3);
    const e = carriedEntries({ loadout: s.loadout, armour: null, inventory: [], weaponProficiencies: profs, weaponLevels: s.levels }).find((x) => x.slot === 1)!;
    const out = unequipWeapon(e, s.loadout, s.inventory, s.levels);
    if (!out.ok) throw new Error("unequip");
    expect(out.weaponLevels.lightsaber).toBe(3);
    const back = carriedEntries({ loadout: out.loadout, armour: null, inventory: out.inventory, weaponProficiencies: profs, weaponLevels: out.weaponLevels }).find((x) => x.origin === "inventory")!;
    expect(back.level).toBe(3);
    const again = equipWeapon(back, out.loadout, out.inventory, profs, out.weaponLevels);
    expect(again.ok && again.loadout[1].level).toBe(3);
  });
  it("survives swapping out and back", () => {
    const s = equipped();
    const blaster = inv("Blaster pistol", "b");
    const e = carriedEntries({ loadout: s.loadout, armour: null, inventory: blaster, weaponProficiencies: profs, weaponLevels: s.levels }).find((x) => x.invId === "b")!;
    const out = swapWeapon(1, e, s.loadout, blaster, profs, s.levels);
    if (!out.ok) throw new Error(out.reason);
    expect(out.weaponLevels.lightsaber).toBe(3);
    const saber = carriedEntries({ loadout: out.loadout, armour: null, inventory: out.inventory, weaponProficiencies: profs, weaponLevels: out.weaponLevels }).find((x) => x.weapon?.id === "lightsaber" && x.origin === "inventory")!;
    const back = swapWeapon(1, saber, out.loadout, out.inventory, profs, out.weaponLevels);
    expect(back.ok && back.loadout[1].level).toBe(3);
  });
  it("survives removing it and adding it again", () => {
    const s = equipped();
    const e = carriedEntries({ loadout: s.loadout, armour: null, inventory: [], weaponProficiencies: profs }).find((x) => x.slot === 1)!;
    const gone = removeFromSlot(e, s.loadout, s.levels);
    expect(gone.weaponLevels.lightsaber).toBe(3);
    const again = equipWeapon(entry(inv("Lightsaber"), gone.weaponLevels), gone.loadout, inv("Lightsaber"), profs, gone.weaponLevels);
    expect(again.ok && again.loadout[1].level).toBe(3);
  });
  it("keeps a level a Hero ticked by hand before levels were saved", () => {
    const old: Weapon[] = [unarmed, { id: "lightsaber", name: "Lightsaber", kind: "", trait: "STR", proficient: true, damage: "1d6" }, blank(2)];
    const e = carriedEntries({ loadout: old, armour: null, inventory: [], weaponProficiencies: profs }).find((x) => x.slot === 1)!;
    const out = unequipWeapon(e, old, [], {});
    expect(out.ok && out.weaponLevels.lightsaber).toBe(2);
  });
  it("lets a path raise a level and never lower one", () => {
    expect(levelOnEntry({}, "lightsaber", profs)).toBe(2);
    expect(levelOnEntry({ lightsaber: 3 }, "lightsaber", profs)).toBe(3);
    expect(levelOnEntry({ lightsaber: 1 }, "lightsaber", profs)).toBe(2);
    expect(levelOnEntry({}, "lightsaber", [])).toBe(0);
  });
  it("changes both slots when the same weapon is in both", () => {
    const w = { id: "lightsaber", name: "Lightsaber", kind: "", trait: "STR" as const, proficient: true, level: 2 as const, damage: "1d6" };
    const r = setWeaponLevel([unarmed, w, { ...w }], {}, 1, 4);
    expect([r.loadout[1].level, r.loadout[2].level, r.weaponLevels.lightsaber]).toEqual([4, 4, 4]);
  });
  it("names the level on carried weapons, nothing when untrained", () => {
    expect(entryTags(entry(inv("Lightsaber"), { lightsaber: 3 }))).toContain("Expertise");
    expect(entryTags(entry(inv("Vibrodagger")))).not.toContain("Proficient");
  });
});

import { withMastery } from "./sheet";
import { MASTERY } from "./weaponLevel";
import { rollBonuses } from "./rollBonuses";

describe("Mastery", () => {
  const none = { skills: {}, saves: {} };
  it("puts Advantage on a skill at Mastery, so a roll starts with one", () => {
    const m = withMastery(none, [{ skill: "Athletics", step: 4 }, { skill: "Stealth", step: 3 }]);
    expect(m.skills.Athletics.advantage).toEqual(["Mastery"]);
    expect(m.skills.Stealth).toBeUndefined();
    expect(rollBonuses(m.skills.Athletics).advantage).toEqual(["Mastery"]);
  });
  it("still names Mastery once when an ability gives Advantage too", () => {
    const base = { skills: { Athletics: { advantage: ["Forest survivor"], disadvantage: [], effects: [] } }, saves: {} };
    const m = withMastery(base, [{ skill: "Athletics", step: 4 }]);
    expect(m.skills.Athletics.advantage).toEqual(["Forest survivor", "Mastery"]);
  });
  it("is level 4", () => expect(MASTERY).toBe(4));
});
