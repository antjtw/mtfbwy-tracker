import { describe, expect, it } from "vitest";
import { buildSheet } from "./sheet";
import { emptyHero } from "./engine";
import { pathDieFeatures } from "./effectsApply";
import { costSentence, markPathCost, pathCostOwed, pathDiceRows, switchOnlyOne, willpowerAfter, type PathRoll } from "./pathDice";

const hero = (p: string, a: string) => {
  const h = emptyHero();
  h.species = { id: "human" };
  h.origin = { id: "everyman" };
  h.path = { id: p, archetypeId: a };
  h.career = { id: "labourer" };
  h.traitArray = { STR: 2, AGI: 1, RES: 1, FOR: 0, INT: 0, PRE: -1 };
  return h;
};
const wp = { wpUsed: 0, wpMax: 6, dying: false };
const rows = (p: string, a: string, roll: PathRoll, held: { key: string; name: string }[] = [], state = wp) => {
  const s = buildSheet(hero(p, a));
  const pathFeatures = held.length ? [...s.pathFeatures, ...pathDieFeatures(hero(p, a), held)] : s.pathFeatures;
  return pathDiceRows({ resources: s.resources, pathFeatures }, roll, state);
};
const names = (r: ReturnType<typeof rows>) => r.map((x) => x.feature ?? "(plain)");
const attack: PathRoll = { kind: "attack" };
const save = (trait: "STR" | "AGI"): PathRoll => ({ kind: "saving", trait });
const melee: PathRoll = { kind: "damage", melee: true };
const ranged: PathRoll = { kind: "damage", melee: false };
const card = (key: string, name: string) => [{ key: `card:${key}`, name }];

describe("path die rows", () => {
  it("Guided Actions covers every Dyad roll, costing 1 on success only", () => {
    for (const k of ["skill", "saving", "attack", "trait", "casting"] as const) expect(names(rows("mystic", "cosmic", { kind: k, trait: "STR" }))).toEqual(["Guided Actions"]);
    expect(names(rows("mystic", "cosmic", melee))).toEqual(["(plain)"]);
    const r = rows("mystic", "cosmic", attack)[0];
    expect([r.cost, r.costWhen, r.help]).toEqual([1, "success", "Guided Actions: mark 1 Willpower if you succeed."]);
  });
  it("Product of Magick covers action rolls, not saving rolls", () => {
    expect(names(rows("sorcerer", "embalmed", attack))).toEqual(["Product of Magick"]);
    expect(names(rows("sorcerer", "embalmed", { kind: "skill" }))).toEqual(["Product of Magick"]);
    expect(names(rows("sorcerer", "embalmed", save("AGI")))).toEqual(["(plain)"]);
  });
  it("Overflowing with Power: Strength saving rolls at no cost, melee damage for 1", () => {
    const h = [{ key: "x", name: "Overflowing with Power" }];
    const st = rows("sorcerer", "embalmed", save("STR"), h).find((x) => x.feature === "Overflowing with Power")!;
    expect([st.cost, st.help]).toEqual([0, "Overflowing with Power: no cost."]);
    expect(names(rows("sorcerer", "embalmed", save("AGI"), h))).not.toContain("Overflowing with Power");
    const dm = rows("sorcerer", "embalmed", melee, h).find((x) => x.feature === "Overflowing with Power")!;
    expect([dm.cost, dm.help]).toEqual([1, "Overflowing with Power: mark 1 Willpower."]);
    expect(names(rows("sorcerer", "embalmed", ranged, h))).not.toContain("Overflowing with Power");
  });
  it("a Hero with no path die gets no row", () => {
    const s = buildSheet(hero("wayfarer", "operative"));
    expect(pathDiceRows({ resources: s.resources.filter((r) => r.spendable), pathFeatures: s.pathFeatures }, attack, wp)).toEqual([]);
  });
  it("a path die on its own has no adjustment row", () => {
    expect(rows("sentinel", "blademaster", { kind: "die" })).toEqual([]);
  });
  it("a Sentinel with no such feature gets one plain row with no cost", () => {
    const r = rows("sentinel", "blademaster", melee);
    expect(r).toHaveLength(1);
    expect([r[0].label, r[0].feature, r[0].cost, r[0].help]).toEqual(["Add Sentinel die (1d4)", undefined, 0, undefined]);
  });
  const sentinel = (key: string, name: string) => card(key, name);
  it("Empowered attack and Crippling blow cover melee damage only", () => {
    for (const [k, n] of [["sentinel.blademaster.empowered-attack", "Empowered attack"], ["sentinel.striker.crippling-blow", "Crippling blow"]] as const) {
      expect(names(rows("sentinel", "blademaster", melee, sentinel(k, n)))).toContain(n);
      expect(names(rows("sentinel", "blademaster", ranged, sentinel(k, n)))).toEqual(["(plain)"]);
      expect(names(rows("sentinel", "blademaster", attack, sentinel(k, n)))).toEqual(["(plain)"]);
    }
  });
  it("Momentus strike covers any damage at no cost, with its condition", () => {
    const r = rows("sentinel", "blademaster", ranged, sentinel("sentinel.striker.momentus-strike", "Momentus strike"));
    expect(r.map((x) => [x.feature, x.cost, x.help])).toEqual([["Momentus strike", 0, "Momentus strike: only if you moved as part of the attack."]]);
  });
  it("Flow of the Force covers melee damage at no cost", () => {
    expect(rows("sentinel", "shadowblade", melee).map((x) => [x.feature, x.cost])).toEqual([["Flow of the Force", 0]]);
    expect(names(rows("sentinel", "shadowblade", ranged))).toEqual(["(plain)"]);
  });
  it("Spiritual Effigy, Overcharge and Smite of the Crusader cost 1 on damage", () => {
    const e = rows("sorcerer", "shaman", ranged, card("sorcerer.shaman.spiritual-effigy", "Spiritual Effigy"));
    expect(e.find((x) => x.feature === "Spiritual Effigy")?.help).toBe("Spiritual Effigy: mark 1 Willpower. Only against your effigy.");
    const t = rows("technologist", "artillerist", ranged, [{ key: "x", name: "Siege Master" }]).find((x) => x.feature === "Overcharge")!;
    expect([t.cost, t.help]).toEqual([1, "Overcharge: mark 1 Willpower."]);
    const sm = rows("devout", "crusader", melee, [{ key: "x", name: "Smite of the Crusader" }]).find((x) => x.feature === "Smite of the Crusader")!;
    expect([sm.cost, sm.help]).toEqual([1, "Smite of the Crusader: mark 1 Willpower."]);
    expect(names(rows("devout", "crusader", ranged, [{ key: "x", name: "Smite of the Crusader" }]))).not.toContain("Smite of the Crusader");
  });
  it("Targeted navigator: no cost, once per rest, hidden once spent", () => {
    const s = buildSheet(hero("technologist", "polestar"));
    const ab = s.abilities.find((a) => a.name === "Targeted navigator")!;
    expect(ab.per).toBe("rest");
    const fresh = pathDiceRows(s, ranged, wp);
    expect(fresh[0]).toMatchObject({ feature: "Targeted navigator", cost: 0, abilityKey: ab.key });
    expect(fresh[0].help).toBe("Targeted navigator: once per rest, only against your Tracked target.");
    const spent = pathDiceRows(s, ranged, { ...wp, spent: { [`ability:${ab.key}`]: 1 } });
    expect(names(spent)).toEqual(["(plain)"]);
  });
  it("Backstab protocol costs 1 and says it needs Hidden", () => {
    const r = rows("technologist", "skeleton-key", ranged, [{ key: "x", name: "Backstab protocol" }]).find((x) => x.feature === "Backstab protocol")!;
    expect([r.cost, r.help]).toEqual([1, "Backstab protocol: mark 1 Willpower. Only when you are Hidden."]);
  });
});

describe("path die cost", () => {
  const mage = () => rows("sorcerer", "embalmed", attack);
  const on = (r: ReturnType<typeof rows>) => ({ [r[0].id]: true });
  it("Product of Magick on a success with Balance changes nothing: mark 1, clear 1", () => {
    const r = mage();
    expect(willpowerAfter(2, 6, { clear: 1 }, pathCostOwed(r, on(r), true))).toBe(2);
  });
  it("on a failure with Despair it marks 2", () => {
    const r = mage();
    expect(willpowerAfter(2, 6, { mark: 1 }, pathCostOwed(r, on(r), false))).toBe(4);
  });
  it("Guided Actions adds 1 on a success and nothing on a failure", () => {
    const r = rows("mystic", "cosmic", attack);
    expect(pathCostOwed(r, on(r), true)).toBe(1);
    expect(pathCostOwed(r, on(r), false)).toBe(0);
  });
  it("a major critical ends with none marked", () => {
    const r = mage();
    expect(willpowerAfter(4, 6, { clear: "all" }, pathCostOwed(r, on(r), true))).toBe(0);
  });
  it("Dying doubles the cost and the words", () => {
    const r = rows("sorcerer", "embalmed", attack, [], { ...wp, dying: true });
    expect(r[0].cost).toBe(2);
    expect(r[0].help).toBe("Product of Magick: mark 2 Willpower.");
    expect(markPathCost(0, 6, pathCostOwed(r, on(r), true)).paid).toBe(2);
  });
  it("not enough Willpower disables a cost paid on use, never one paid on success", () => {
    const use = rows("sorcerer", "embalmed", attack, [], { wpUsed: 6, wpMax: 6, dying: false });
    expect([use[0].disabled, use[0].help]).toEqual([true, "Not enough Willpower"]);
    const later = rows("mystic", "cosmic", attack, [], { wpUsed: 6, wpMax: 6, dying: false });
    expect(later[0].disabled).toBe(false);
    expect(markPathCost(6, 6, 1).used).toBe(6);
  });
  it("only one path die can be on at a time on damage, but many on a Dyad roll", () => {
    expect(switchOnlyOne({ a: true }, "b", true, true)).toEqual({ b: true });
    expect(switchOnlyOne({ a: true }, "b", true, false)).toEqual({ a: true, b: true });
    expect(switchOnlyOne({ a: true }, "a", false, true)).toEqual({ a: false });
  });
  it("says the cost before it happens", () => {
    const r = rows("mystic", "cosmic", attack);
    expect(costSentence(r, on(r), null)).toBe("Guided Actions marks 1 Willpower if you succeed.");
    expect(costSentence(r, {}, null)).toBe("");
  });
});

import { keysToClear, refreshOf, usesOf } from "./sheet";
describe("once per rest", () => {
  it("is read as a use that comes back after either rest", () => {
    expect(refreshOf("You may use this once per rest.")).toBe("rest");
    expect(refreshOf("Once per short rest")).toBe("short");
    expect(usesOf("Twice per rest")).toBe(2);
  });
  it("is cleared by a short rest and a full rest", () => {
    const s = buildSheet(hero("technologist", "polestar"));
    const key = `ability:${s.abilities.find((a) => a.name === "Targeted navigator")!.key}`;
    expect(keysToClear(s, "short")).toContain(key);
    expect(keysToClear(s, "full")).toContain(key);
  });
  it("gives the four other abilities worded that way a use count", () => {
    const entries = (require("../../content/effects/effects.json") as { entries: { key: string; text: string }[] }).entries;
    for (const k of ["card:sorcerer.embalmed.spiritual-salvation", "card:technologist.safety-net.reassurance", "species:tusken:savage-protector", "species:tusken:war-cry"]) {
      expect(refreshOf(entries.find((x) => x.key === k)!.text), k).toBe("rest");
    }
  });
});
