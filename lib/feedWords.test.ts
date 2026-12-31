import { describe, expect, it } from "vitest";
import { CRIT_FAILURE_TABLE, CONDITION_BODY, plain, wordsFor, type Fact, type Words } from "./feedWords";

const ME = "acct-me";
const dago = { name: "Dago Lomek", owner: ME };
const vez = { name: "Vezulok Khargon", owner: "acct-v" };
const tristan = { name: "Tristan Topaz", owner: "acct-t" };
const trooper = { name: "Shield Trooper 3" };

const they = (f: Fact) => plain(wordsFor(f, "someone-else"));
const you = (f: Fact) => plain(wordsFor(f, ME));
const text = (w: Words) => w.body.map((p) => (p.strong ? `**${p.text}**` : p.text)).join("");

describe("a Hero rolls", () => {
  const landed = { kind: "roll_landed", hero: dago, what: "attack", tone: "balance", total: 24 } as const;
  it("the dice land", () => {
    expect(they(landed)).toBe("Dago Lomek made an attack roll. They rolled 24 with Balance.");
    expect(you(landed)).toBe("You made an attack roll. You rolled 24 with Balance.");
    expect(text(wordsFor(landed, null))).toBe("They rolled **24 with Balance**.");
  });
  it("uses a and an", () => {
    expect(wordsFor({ ...landed, what: "Stealth" }, null).title).toBe("Dago Lomek made a Stealth roll");
    expect(wordsFor({ ...landed, what: "Athletics" }, null).title).toBe("Dago Lomek made an Athletics roll");
  });
  it("the dice land on a critical", () => {
    const f = { kind: "roll_landed", hero: dago, what: "attack", crit: "failure", die: 1 } as const;
    expect(they(f)).toBe("Dago Lomek rolled a critical failure. Both dice show 1.");
    expect(you(f)).toBe("You rolled a critical failure. Both dice show 1.");
    expect(wordsFor({ ...f, crit: "minor", die: 7 }, null).title).toBe("Dago Lomek rolled a minor critical success!");
  });
  it("Defiant", () => {
    expect(they({ ...landed, tone: "despair", total: 28, defiant: true })).toContain("They rolled 28 with Despair after using Defiant.");
  });
  const settled = (o: object) => ({ ...landed, kind: "roll_settled", ...o }) as Fact;
  it("success with Balance", () => {
    const f = settled({ success: true, change: { willpower: -1 } });
    expect(they(f)).toBe("Dago Lomek made an attack roll. They rolled 24 with Balance and succeeded, clearing 1 Willpower slot.");
    expect(you(f)).toBe("You made an attack roll. You rolled 24 with Balance and succeeded, clearing 1 Willpower slot.");
  });
  it("leaves out a Willpower change that did not happen", () => {
    expect(text(wordsFor(settled({ success: true, change: {} }), null))).toBe("They rolled **24 with Balance** and succeeded.");
    expect(text(wordsFor(settled({ success: false, change: { focusToGM: true } }), null))).toBe("They rolled **24 with Balance** and failed. The Focus shifts to the GM.");
  });
  it("success with Despair", () => {
    const f = settled({ tone: "despair", total: 18, what: "Stealth", success: true, change: { despair: 1, freeMove: true } });
    expect(they(f)).toBe("Dago Lomek made a Stealth roll. They rolled 18 with Despair and succeeded. The GM gains 1 Despair and a free move.");
  });
  it("failure with Balance", () => {
    const f = settled({ total: 11, what: "Strength saving", success: false, change: { willpower: -1, focusToGM: true } });
    expect(they(f)).toBe("Dago Lomek made a Strength saving roll. They rolled 11 with Balance and failed, clearing 1 Willpower slot. The Focus shifts to the GM.");
  });
  it("failure with Despair", () => {
    const f = settled({ tone: "despair", total: 9, what: "Force push", success: false, change: { willpower: 1, despair: 1, focusToGM: true } });
    expect(they(f)).toBe("Dago Lomek made a Force push roll. They rolled 9 with Despair and failed, marking 1 Willpower slot. The GM gains 1 Despair and the Focus.");
  });
  it("minor and major critical", () => {
    const minor = { kind: "roll_settled", hero: dago, what: "attack", crit: "minor", die: 7, success: true, change: { willpower: -3 } } as const;
    expect(they(minor)).toBe("Dago Lomek rolled a minor critical success! Both dice show 7. They cleared 3 Willpower slots.");
    expect(you(minor)).toBe("You rolled a minor critical success! Both dice show 7. You cleared 3 Willpower slots.");
    const major = { ...minor, crit: "major", die: 12, change: { willpower: "all" } } as Fact;
    expect(they(major)).toContain("Both dice show 12. They cleared all their Willpower slots.");
    expect(you(major)).toContain("You cleared all your Willpower slots.");
  });
  it("a critical with no Willpower to clear says nothing about it", () => {
    expect(text(wordsFor({ kind: "roll_settled", hero: dago, what: "attack", crit: "minor", die: 7, success: true, change: {} }, null))).toBe("Both dice show **7**.");
  });
  it("critical failure", () => {
    const f = { kind: "roll_settled", hero: dago, what: "attack", crit: "failure", die: 1, success: false, change: { willpower: 3, despair: 3, focusToGM: true } } as const;
    expect(they(f)).toBe("Dago Lomek rolled a critical failure. Both dice show 1. They marked 3 Willpower slots. The GM gains 3 Despair and the Focus.");
    expect(you(f)).toContain("You marked 3 Willpower slots.");
  });
  it("disregarded", () => {
    expect(they({ ...landed, kind: "roll_disregarded" })).toBe("Dago Lomek made an attack roll. They rolled 24 with Balance, then disregarded it.");
    expect(you({ ...landed, kind: "roll_disregarded" })).toBe("You made an attack roll. You rolled 24 with Balance, then disregarded it.");
  });
  it("critical failure outcome, as they and as you, for every roll", () => {
    expect(they({ kind: "crit_outcome", hero: dago, roll: 16 })).toBe("Dago Lomek rolled on the Critical failure table. They rolled 16. Their armour is compromised, and they mark 2 Armour slots.");
    expect(you({ kind: "crit_outcome", hero: dago, roll: 16 })).toBe("You rolled on the Critical failure table. You rolled 16. Your armour is compromised, and you mark 2 Armour slots.");
    for (let n = 1; n <= 20; n++) {
      expect(CRIT_FAILURE_TABLE[n], `row ${n}`).toBeTruthy();
      const t = text(wordsFor({ kind: "crit_outcome", hero: dago, roll: n }, ME));
      expect(t, `you ${n}`).not.toMatch(/\b(They|they|Their|their|them)\b/);
      expect(text(wordsFor({ kind: "crit_outcome", hero: dago, roll: n }, null)), `they ${n}`).not.toMatch(/\b(You|you|Your|your)\b/);
    }
    expect(text(wordsFor({ kind: "crit_outcome", hero: dago, roll: 9 }, ME))).toBe("You rolled **9**. An adversary in range makes a free attack against you before the GM makes a move.");
    expect(text(wordsFor({ kind: "crit_outcome", hero: dago, roll: 7 }, null))).toContain("If they are not Force-sensitive, they gain the Frightened condition.");
  });
  it("damage", () => {
    const f = { kind: "damage", hero: dago, amount: 8, weapon: "Blaster pistol" } as const;
    expect(they(f)).toBe("Dago Lomek made a damage roll. They rolled 8 damage with their blaster pistol.");
    expect(you(f)).toBe("You made a damage roll. You rolled 8 damage with your blaster pistol.");
    expect(they({ ...f, amount: 20, crit: "major" })).toBe("Dago Lomek made a damage roll. They rolled 20 damage with their blaster pistol, on a major critical.");
  });
  it("a path die's cost, marked on Done", () => {
    expect(they({ kind: "damage", hero: dago, amount: 8, weapon: "Blaster pistol", willpower: 1 })).toBe("Dago Lomek made a damage roll. They rolled 8 damage with their blaster pistol, marking 1 Willpower slot.");
    expect(you({ kind: "damage", hero: dago, amount: 20, weapon: "Blaster pistol", crit: "major", willpower: 2 })).toContain("on a major critical, marking 2 Willpower slots.");
  });
  it("path die alone, and other dice", () => {
    expect(they({ kind: "path_die", hero: dago, name: "Sentinel", amount: 4, willpower: 1 })).toBe("Dago Lomek rolled their Sentinel die. They rolled 4, marking 1 Willpower slot.");
    expect(you({ kind: "path_die", hero: dago, name: "Sentinel", amount: 4 })).toBe("You rolled your Sentinel die. You rolled 4.");
    expect(they({ kind: "other_dice", hero: dago, dice: "2d6", total: 9 })).toBe("Dago Lomek rolled 2d6. The total is 9.");
  });
});

describe("a Hero changes", () => {
  it("Fury", () => {
    expect(they({ kind: "fury_begins", hero: vez, willpower: 1 })).toBe("Vezulok Khargon has entered Fury! They marked 1 Willpower slot.");
    expect(you({ kind: "fury_begins", hero: { ...vez, owner: ME }, willpower: 1 })).toBe("You have entered Fury! You marked 1 Willpower slot.");
    expect(wordsFor({ kind: "fury_begins", hero: vez }, null).body).toEqual([]);
    expect(they({ kind: "fury_ends", hero: vez, why: "hit_points" })).toBe("Vezulok Khargon’s Fury has ended. They marked their last Hit Point slot.");
    expect(you({ kind: "fury_ends", hero: { ...vez, owner: ME }, why: "hit_points" })).toBe("Your Fury has ended. You marked your last Hit Point slot.");
    expect(text(wordsFor({ kind: "fury_ends", hero: vez, why: "rest" }, null))).toBe("It ended with the rest.");
    expect(text(wordsFor({ kind: "fury_ends", hero: vez, why: "chose" }, null))).toBe("They chose to end it.");
  });
  it("a damage level, and Willpower ticked by hand", () => {
    expect(they({ kind: "damage_taken", hero: tristan, slots: 3, left: 4, level: "severe" })).toBe("Tristan Topaz took severe damage. They marked 3 Hit Point slots. They have 4 left.");
    expect(they({ kind: "willpower_marked", hero: tristan, slots: 3, left: 4 })).toBe("Tristan Topaz marked Willpower. They marked 3 Willpower slots. They have 4 left.");
    expect(they({ kind: "willpower_cleared", hero: tristan, slots: 1 })).toBe("Tristan Topaz cleared Willpower. They cleared 1 Willpower slot.");
    expect(you({ kind: "willpower_marked", hero: { ...tristan, owner: ME }, slots: 1 })).toBe("You marked Willpower. You marked 1 Willpower slot.");
  });
  it("damage and healing", () => {
    expect(they({ kind: "damage_taken", hero: tristan, slots: 2, left: 3 })).toBe("Tristan Topaz took damage. They marked 2 Hit Point slots. They have 3 left.");
    expect(text(wordsFor({ kind: "damage_taken", hero: tristan, slots: 2 }, null))).toBe("They marked **2 Hit Point slots**.");
    expect(they({ kind: "healed", hero: tristan, slots: 2 })).toBe("Tristan Topaz recovered. They cleared 2 Hit Point slots.");
    const by = { kind: "healed_by", healer: dago, hero: tristan, slots: 2 } as const;
    expect(wordsFor(by, "x").title).toBe("Dago Lomek healed Tristan Topaz");
    expect(text(wordsFor(by, "x"))).toBe("Tristan Topaz cleared **2 Hit Point slots**.");
    expect(plain(wordsFor(by, "acct-t"))).toBe("Dago Lomek healed you. You cleared 2 Hit Point slots.");
    expect(plain(wordsFor(by, ME))).toBe("You healed Tristan Topaz. Tristan Topaz cleared 2 Hit Point slots.");
  });
  it("Dying", () => {
    expect(they({ kind: "dying", hero: tristan })).toBe("Tristan Topaz is Dying. They marked their last Hit Point slot.");
    expect(you({ kind: "dying", hero: { ...tristan, owner: ME } })).toBe("You are Dying. You marked your last Hit Point slot.");
    expect(they({ kind: "dying_ends", hero: tristan, slots: 1 })).toBe("Tristan Topaz is no longer Dying. They cleared 1 Hit Point slot.");
    expect(you({ kind: "dying_ends", hero: { ...tristan, owner: ME }, slots: 1 })).toBe("You are no longer Dying. You cleared 1 Hit Point slot.");
  });
  it("conditions, every one", () => {
    for (const c of Object.keys(CONDITION_BODY)) {
      expect(wordsFor({ kind: "condition_begins", hero: vez, condition: c }, null).title).toBe(`Vezulok Khargon is ${c}`);
      expect(text(wordsFor({ kind: "condition_begins", hero: { ...vez, owner: ME }, condition: c }, ME))).not.toMatch(/\b(They|they|Their|their)\b/);
    }
    expect(they({ kind: "condition_begins", hero: vez, condition: "Frightened" })).toBe("Vezulok Khargon is Frightened. They have Disadvantage while the source is in sight.");
    expect(you({ kind: "condition_begins", hero: { ...vez, owner: ME }, condition: "Hidden" })).toBe("You are Hidden. Your attacks have Advantage.");
    expect(they({ kind: "condition_ends", hero: vez, condition: "Frightened", why: "countdown" })).toBe("Vezulok Khargon is no longer Frightened. The Countdown ran out.");
    expect(they({ kind: "condition_ends", hero: vez, condition: "Frightened", why: "rest" })).toBe("Vezulok Khargon is no longer Frightened. It ended with the rest.");
    expect(they({ kind: "condition_ends", hero: vez, condition: "Frightened", why: "willpower", willpower: 1 })).toBe("Vezulok Khargon is no longer Frightened. They marked 1 Willpower slot.");
  });
  it("leaves out a reason or a count that is not known", () => {
    expect(they({ kind: "condition_ends", hero: vez, condition: "Prone" })).toBe("Vezulok Khargon is no longer Prone.");
    expect(they({ kind: "dying_ends", hero: tristan })).toBe("Tristan Topaz is no longer Dying.");
  });
  it("a feature used, and a death move", () => {
    expect(they({ kind: "feature_used", hero: vez, feature: "Evade", willpower: 1 })).toBe("Vezulok Khargon used Evade. They marked 1 Willpower slot.");
    expect(they({ kind: "feature_used", hero: vez, feature: "Evade", left: 1 })).toBe("Vezulok Khargon used Evade. They have 1 use left.");
    expect(they({ kind: "death_move", hero: vez, move: "Blaze of Glory" })).toBe("Vezulok Khargon made a death move. They chose Blaze of Glory.");
    expect(you({ kind: "death_move", hero: { ...vez, owner: ME }, move: "Blaze of Glory" })).toBe("You made a death move. You chose Blaze of Glory.");
  });
});

describe("the GM or an adversary acts", () => {
  it("an attack", () => {
    const hit = { kind: "adversary_attack", adversary: trooper, target: dago, roll: 17, hit: true, slots: 2 } as const;
    expect(they(hit)).toBe("Shield Trooper 3 attacked Dago Lomek. They rolled 17 and hit. Dago Lomek marked 2 Hit Point slots.");
    expect(you(hit)).toBe("Shield Trooper 3 attacked you. They rolled 17 and hit. You marked 2 Hit Point slots.");
    expect(they({ ...hit, roll: 9, hit: false })).toBe("Shield Trooper 3 attacked Dago Lomek. They rolled 9 and missed.");
  });
  it("features, defeat and Despair", () => {
    expect(they({ kind: "adversary_feature", adversary: trooper, feature: "Suppressing fire", despair: 2 })).toBe("Shield Trooper 3 used Suppressing fire. The GM spent 2 Despair.");
    expect(they({ kind: "adversary_defeated", adversary: trooper })).toBe("Shield Trooper 3 is defeated. They have no Hit Point slots left.");
    expect(they({ kind: "despair_spent", reason: "interrupted the Focus", spent: 3, left: 4 })).toBe("The GM interrupted the Focus. They spent 3 Despair. They have 4 left.");
    expect(they({ kind: "despair_spent", spent: 1, left: 4 })).toBe("The GM spent 1 Despair. They have 4 Despair left.");
    expect(they({ kind: "despair_raised", by: 2, value: 6 })).toBe("The GM gained 2 Despair. They have 6 Despair.");
  });
  it("rests, Countdowns and maps", () => {
    expect(they({ kind: "rest_begins", rest: "short", moves: 2, despair: 3 })).toBe("The GM started a short rest. Each Hero can choose two moves. The GM gains 3 Despair.");
    expect(text(wordsFor({ kind: "countdown_ended", name: "Blast doors closing" }, null))).toBe("**Blast doors closing** ran out.");
    expect(they({ kind: "new_map", place: "Docking Bay 94" })).toBe("The GM opened a new map. The group is at Docking Bay 94.");
  });
});

describe("names", () => {
  it("uses names for both Heroes when one person has two", () => {
    expect(wordsFor({ kind: "roll_landed", hero: dago, what: "attack", tone: "balance", total: 24 }, ME, { names: true }).title).toBe("Dago Lomek made an attack roll");
  });
  it("a long name stays whole", () => {
    const long = "Vezulok Khargon of the Seventeen Burning Moons";
    expect(wordsFor({ kind: "dying", hero: { name: long } }, null).title).toBe(`${long} is Dying`);
  });
});
