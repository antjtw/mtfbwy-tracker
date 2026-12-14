import { describe, expect, it } from "vitest";
import { rollModifiers } from "./rollModifiers";
import { buildSheet, keysToClear, refreshOf } from "./sheet";
import { choiceKey, emptyHero, pathKey } from "./engine";

describe("sheet", () => {
  it("reads how often an ability comes back", () => {
    expect(refreshOf("Once per Full Rest, you may reroll a failed Skulduggery roll")).toBe("full");
    expect(refreshOf("Once per short rest, reroll a failed Survival or Perception check")).toBe("short");
    expect(refreshOf("Once per session, you may declare you know someone here")).toBe("session");
    expect(refreshOf("You have Advantage on Coercion rolls")).toBeUndefined();
  });

  it("builds passives, resources and abilities, and says what a rest clears", () => {
    const h = emptyHero();
    h.species = { id: "wookiee" };
    h.origin = { id: "survivor" };
    h.choices = { [choiceKey("origin:survivor", "skill")]: "Insight", [choiceKey(pathKey("marauder"), "skills")]: ["Athletics", "Survival"] };
    h.path = { id: "marauder", archetypeId: "berserker" };
    h.career = { id: "smuggler" };
    h.traitArray = { STR: 2, AGI: 0, RES: 1, FOR: 0, INT: 0, PRE: -1 };
    const s = buildSheet(h);
    expect(s.passives.map((p) => p.name)).toEqual(["Insight", "Force", "Perception"]);
    expect(s.passives[1].value).toBe(12 + s.traits.find((t) => t.trait === "FOR")!.modifier);
    expect(s.speed.metres).toBe(9);
    expect(s.skills).toHaveLength(18);
    const charm = s.abilities.find((a) => a.name === "Deceptive Charm");
    expect(charm?.per).toBe("full");
    expect(keysToClear(s, "short")).not.toContain(`ability:${charm!.key}`);
    expect(keysToClear(s, "full")).toContain(`ability:${charm!.key}`);
    expect(s.resources.find((r) => r.name === "Fury")?.spendable).toBe(true);
  });

  it("reads advantage and disadvantage on skills and saves from the wording", () => {
    
    const m = rollModifiers([
      { name: "Feared", text: "You have Advantage on Coercion rolls" },
      { name: "Hidden Compartments", text: "You have Advantage on Stealth or Skulduggery rolls when concealing items" },
      { name: "Optimistic Courage", text: "You have disadvantage on Insight rolls to detect deception or hostile intent." },
      { name: "Agile", text: "Advantage on Agility saving rolls" },
      { name: "Distraction tactics", text: "you may grant one ally Advantage on their next attack roll against that adversary." },
    ]);
    expect(m.skills.Coercion.advantage).toEqual(["Feared"]);
    expect(Object.keys(m.skills).sort()).toEqual(["Coercion", "Insight", "Skulduggery", "Stealth"]);
    expect(m.skills.Insight.disadvantage).toEqual(["Optimistic Courage"]);
    expect(m.saves.AGI?.advantage).toEqual(["Agile"]);
  });

  it("adds chosen cards to the abilities, grouped by how they're used", async () => {
    const { BUNDLED_CARDS } = await import("./cards");
    const h = emptyHero();
    h.species = { id: "wookiee" };
    h.origin = { id: "force-sensitive" };
    h.path = { id: "mystic", archetypeId: "cosmic" };
    h.career = { id: "jedi-knight" };
    h.traitArray = { STR: 0, AGI: 1, RES: 1, FOR: 2, INT: 0, PRE: -1 };
    h.choices = { [choiceKey(pathKey("mystic"), "skills")]: ["Athletics", "Insight"] };
    const evade = BUNDLED_CARDS.find((c) => c.name === "Foreseen evade")!;
    h.levelLog = [{ characterLevel: 2, pathId: "mystic", archetypeId: "cosmic", picks: [], cardId: evade.id }];
    const s = buildSheet(h, BUNDLED_CARDS);
    const a = s.abilities.find((x) => x.key === `card:${evade.id}`);
    expect(a?.name).toBe("Foreseen evade");
    expect(a?.kind).toBe("trigger");
    expect(buildSheet(h).abilities.some((x) => x.key.startsWith("card:"))).toBe(false);
  });
});

describe("roll effects", () => {
  const r = (text: string) => rollModifiers([{ name: "Gift", text }]);
  it("marks an effect with no situation as unconditional", () => {
    const e = r("You have Advantage on Coercion rolls.").skills["Coercion"].effects[0];
    expect(e.conditional).toBe(false);
    expect(e.text).toBe("Advantage on Coercion rolls.");
  });
  it("treats a lead-in or a trailing condition as conditional and keeps it short", () => {
    const a = r("When concealing items, you have Advantage on Stealth rolls. You can carry more.").skills["Stealth"].effects[0];
    expect(a.conditional).toBe(true);
    expect(a.text).toBe("Advantage on Stealth rolls when concealing items.");
    const b = r("You ignore the effects of cold climates and you have Advantage on Perception or Investigation rolls related to smell").skills["Perception"].effects[0];
    expect(b.conditional).toBe(true);
    expect(b.text).toBe("Advantage on Perception or Investigation rolls related to smell.");
  });
  it("does not read a second effect in the sentence as a condition", () => {
    const m = r("You have Advantage on Insight rolls, and Disadvantage on Deception rolls.");
    expect(m.skills["Insight"].effects[0].conditional).toBe(false);
    expect(m.skills["Deception"].effects[0].conditional).toBe(false);
    expect(m.skills["Insight"].effects[0].text).toBe("Advantage on Insight rolls.");
  });
});

describe("usesOf", () => {
  it("reads how many uses the wording gives", async () => {
    const { usesOf } = await import("./sheet");
    expect(usesOf("Once per full rest, you may reroll")).toBe(1);
    expect(usesOf("You can do this twice per short rest")).toBe(2);
    expect(usesOf("three times per session")).toBe(3);
    expect(usesOf("no limit here")).toBe(1);
  });
});

describe("shared uses", () => {
  it("ties a feature that points at the Fury section to the Fury count", () => {
    const h = emptyHero();
    h.species = { id: "wookiee" };
    h.origin = { id: "survivor" };
    h.choices = { [choiceKey("origin:survivor", "skill")]: "Insight", [choiceKey(pathKey("marauder"), "skills")]: ["Athletics", "Survival"] };
    h.path = { id: "marauder", archetypeId: "tank" };
    h.career = { id: "smuggler" };
    const s = buildSheet(h);
    const fury = s.resources.find((r) => r.name === "Fury")!;
    const a = s.abilities.find((x) => x.resourceKey === fury.key);
    expect(a).toBeTruthy();
    expect(a!.uses).toBe(fury.count);
    expect(a!.per).toBe("full");
    expect(a!.text).not.toMatch(/listed in the Fury section/);
  });
});

describe("effects that hold while a state lasts", () => {
  it("reads Frenzy Fury as Strength based rolls while in Fury, not as a standing bonus", () => {
    const m = rollModifiers([{ name: "Frenzy Fury", text: "Mark off a Willpower to enter Fury, gaining the following:\n1. advantage on Strength based skill and saving rolls\n2. add additional Fury Damage to damage rolls\nFury lasts 1 minute, ending early if:\n- all Hit Point slots are expended" }]);
    const ath = m.skills["Athletics"].effects[0];
    expect(ath.conditional).toBe(true);
    expect(ath.text).toBe("Advantage on Strength based rolls while in Fury.");
    expect(m.skills["Coercion"].effects[0].conditional).toBe(true);
    expect(m.saves.STR!.effects[0].text).toBe("Advantage on Strength based rolls while in Fury.");
    expect(m.skills["Stealth"]).toBeUndefined();
  });
});

describe("states", () => {
  it("keeps the state an effect depends on", () => {
    const m = rollModifiers([{ name: "Frenzy Fury", text: "Mark off a Willpower to enter Fury, gaining the following:\n1. advantage on Strength based skill and saving rolls" }]);
    expect(m.skills["Athletics"].effects[0].state).toBe("fury");
  });
});

describe("stateGains", () => {
  it("lists what a state gives", async () => {
    const { stateGains } = await import("./rollModifiers");
    const g = stateGains("Mark off a Willpower to enter Fury, gaining the following:\n1. advantage on Strength based skill and saving rolls\n2. add additional Fury Damage to damage rolls\nFury lasts 1 minute");
    expect(g).toEqual({ state: "Fury", items: ["Advantage on Strength based skill and saving rolls", "Add additional Fury Damage to damage rolls"] });
    expect(stateGains("Once per full rest, you may reroll")).toBeNull();
  });
});

describe("dropped starter-pack items", () => {
  it("leaves them off the carried gear, and out of the slot count", () => {
    const h = emptyHero();
    h.career = { id: "freedom-fighter" };
    const all = buildSheet(h).gear.pack!.items.map((i) => i.name);
    expect(all).toContain("Bedroll");
    h.play = { used: {}, droppedPack: ["bedroll", "Glowrod"] };
    const kept = buildSheet(h).gear.pack!.items.map((i) => i.name);
    expect(kept).not.toContain("Bedroll");
    expect(kept).not.toContain("Glowrod");
    expect(kept.length).toBe(all.length - 2);
  });
});
