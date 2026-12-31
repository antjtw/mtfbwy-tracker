import { describe, expect, it } from "vitest";
import { CRIT_FAILURE_TABLE, CONDITION_BODY, NOT_DONE_FOR_YOU, plain, sheetChangeWords, wordsFor, type Fact, type Words } from "./feedWords";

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
    expect(you({ kind: "crit_outcome", hero: dago, roll: 16 })).toBe("You rolled on the Critical failure table. You rolled 16. Your armour is compromised, and you mark 2 Armour slots. This is not done for you.");
    for (let n = 1; n <= 20; n++) {
      expect(CRIT_FAILURE_TABLE[n], `row ${n}`).toBeTruthy();
      const t = text(wordsFor({ kind: "crit_outcome", hero: dago, roll: n }, ME));
      expect(t, `you ${n}`).not.toMatch(/\b(They|they|Their|their|them)\b/);
      expect(text(wordsFor({ kind: "crit_outcome", hero: dago, roll: n }, null)), `they ${n}`).not.toMatch(/\b(You|you|Your|your)\b/);
    }
    // Only the rolls that change your own sheet end by saying the app did not do it. Everyone else never reads it.
    for (let n = 1; n <= 20; n++) {
      expect(text(wordsFor({ kind: "crit_outcome", hero: dago, roll: n }, ME)).endsWith("This is not done for you."), `you ${n}`).toBe([1, 2, 5, 7, 10, 11, 14, 15, 16].includes(n));
      expect(text(wordsFor({ kind: "crit_outcome", hero: dago, roll: n }, null)), `they ${n}`).not.toContain("not done");
    }
    expect([...NOT_DONE_FOR_YOU].sort((a, b) => a - b)).toEqual([1, 2, 5, 7, 10, 11, 14, 15, 16]);
    expect(text(wordsFor({ kind: "crit_outcome", hero: dago, roll: 9 }, ME))).toBe("You rolled **9**. An adversary in range makes a free attack against you before the GM makes a move.");
    expect(text(wordsFor({ kind: "crit_outcome", hero: dago, roll: 7 }, null))).toContain("If they are not Force-sensitive, they gain the Frightened condition.");
  });
  it("damage", () => {
    const f = { kind: "damage", hero: dago, amount: 8, weapon: "Blaster pistol" } as const;
    expect(they(f)).toBe("Dago Lomek made a damage roll. They rolled 8 damage with their blaster pistol.");
    expect(you(f)).toBe("You made a damage roll. You rolled 8 damage with your blaster pistol.");
    expect(they({ ...f, amount: 20, crit: "major" })).toBe("Dago Lomek made a damage roll. They rolled 20 damage with their blaster pistol, on a major critical.");
  });
  it("an unarmed attack is called one", () => {
    expect(they({ kind: "damage", hero: dago, amount: 3, weapon: "Unarmed" })).toBe("Dago Lomek made a damage roll. They rolled 3 damage with their unarmed attack.");
    expect(you({ kind: "damage", hero: dago, amount: 3, weapon: "Unarmed" })).toBe("You made a damage roll. You rolled 3 damage with your unarmed attack.");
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

describe("what a roll did to your sheet", () => {
  const say = (c: Parameters<typeof sheetChangeWords>[0]) => {
    const w = sheetChangeWords(c);
    return `${w.title} | ${text(w)}`;
  };
  const base = { what: "Stealth", max: 6 } as const;

  it("success with Balance", () => {
    expect(say({ ...base, success: true, tone: "balance", op: "clear", cleared: 1, left: 5 })).toBe("You cleared 1 Willpower slot | You have **5 of 6** left. Your Stealth roll succeeded with Balance.");
  });
  it("success with Despair: nothing changed, and it says so", () => {
    expect(say({ ...base, success: true, tone: "despair", op: "none", left: 4, despair: 1, freeMove: true })).toBe("Your Stealth roll succeeded | Your Willpower has not changed. The GM gains 1 Despair and a free move.");
  });
  it("failure with Balance", () => {
    expect(say({ ...base, what: "Strength saving", success: false, tone: "balance", op: "clear", cleared: 1, left: 5, focusToGM: true })).toBe(
      "You cleared 1 Willpower slot | You have **5 of 6** left. Your Strength saving roll failed with Balance. The Focus shifts to the GM.",
    );
  });
  it("failure with Despair", () => {
    expect(say({ ...base, what: "Force push", success: false, tone: "despair", op: "mark", resultMarked: 1, left: 3, despair: 1, focusToGM: true })).toBe(
      "You marked 1 Willpower slot | You have **3 of 6** left. Your Force push roll failed with Despair. The GM gains 1 Despair and the Focus.",
    );
  });
  it("minor critical", () => {
    expect(say({ ...base, crit: "minor", success: true, op: "clear", cleared: 3, left: 5 })).toBe("You cleared 3 Willpower slots | You have **5 of 6** left. You rolled a minor critical success!");
  });
  it("minor critical clears the number that really changed", () => {
    expect(say({ ...base, crit: "minor", success: true, op: "clear", cleared: 2, left: 0 })).toBe("You cleared 2 Willpower slots | You have **0 of 6** left. You rolled a minor critical success!");
  });
  it("major critical", () => {
    expect(say({ ...base, crit: "major", success: true, op: "clear", all: true, cleared: 4, left: 6 })).toBe("You cleared all your Willpower slots | You have **6 of 6** left. You rolled a major critical success!");
  });
  it("critical failure", () => {
    expect(say({ ...base, crit: "failure", success: false, op: "mark", resultMarked: 3, left: 1, despair: 3, focusToGM: true })).toBe(
      "You marked 3 Willpower slots | You have **1 of 6** left. You rolled a critical failure. The GM gains 3 Despair and the Focus.",
    );
  });
  it("it took your last slot", () => {
    expect(say({ ...base, success: false, tone: "despair", op: "mark", resultMarked: 1, left: 0, despair: 1, focusToGM: true })).toBe(
      "You marked your last Willpower slot | You have **0 of 6** left. Your Stealth roll failed with Despair. The GM gains 1 Despair and the Focus.",
    );
  });
  it("it took your last few", () => {
    expect(say({ ...base, crit: "failure", success: false, op: "mark", resultMarked: 3, left: 0, despair: 3, focusToGM: true })).toBe(
      "You marked your last 3 Willpower slots | You have **0 of 6** left. You rolled a critical failure. The GM gains 3 Despair and the Focus.",
    );
  });
  it("nothing was marked, so nothing to clear", () => {
    expect(say({ ...base, success: true, tone: "balance", op: "clear", cleared: 0, left: 0 })).toBe("Your Stealth roll succeeded | You had no marked Willpower slots to clear.");
    expect(say({ ...base, success: false, tone: "balance", op: "clear", cleared: 0, left: 0, focusToGM: true })).toBe("Your Stealth roll failed | You had no marked Willpower slots to clear. The Focus shifts to the GM.");
  });
  it("every slot was already marked", () => {
    expect(say({ ...base, success: false, tone: "despair", op: "mark", resultMarked: 0, left: 6, despair: 1, focusToGM: true })).toBe(
      "Your Stealth roll failed | You had no Willpower slots left to mark. The GM gains 1 Despair and the Focus.",
    );
  });
  it("a critical with nothing to clear or mark keeps its own title", () => {
    expect(say({ ...base, crit: "minor", success: true, op: "clear", cleared: 0, left: 0 })).toBe("You rolled a minor critical success! | You had no marked Willpower slots to clear.");
    expect(say({ ...base, crit: "failure", success: false, op: "mark", resultMarked: 0, left: 6, despair: 3, focusToGM: true })).toBe(
      "You rolled a critical failure | You had no Willpower slots left to mark. The GM gains 3 Despair and the Focus.",
    );
  });
  it("a path die: cleared and marked, and they cancel out", () => {
    expect(say({ ...base, what: "attack", success: true, tone: "balance", op: "clear", cleared: 1, costMarked: 1, left: 3, feature: "Guided Actions" })).toBe(
      "Your attack roll succeeded | You cleared 1 Willpower slot, then marked 1 for Guided Actions.",
    );
  });
  it("a path die: cleared and marked, and they do not", () => {
    expect(say({ ...base, max: 9, crit: "minor", success: true, op: "clear", cleared: 3, costMarked: 1, left: 5, feature: "Guided Actions" })).toBe(
      "You cleared 2 Willpower slots | You have **5 of 9** left. You cleared 3, then marked 1 for Guided Actions. You rolled a minor critical success!",
    );
  });
  it("a path die: only the cost", () => {
    expect(say({ ...base, max: 9, what: "attack", success: true, tone: "balance", op: "clear", cleared: 0, costMarked: 1, left: 5, feature: "Guided Actions" })).toBe(
      "You marked 1 Willpower slot | You have **5 of 9** left. That was for Guided Actions. Your attack roll succeeded with Balance.",
    );
  });
  it("a path die with no feature name says 'your path die'", () => {
    expect(say({ ...base, success: true, tone: "despair", op: "none", costMarked: 1, left: 3 })).toBe("You marked 1 Willpower slot | You have **3 of 6** left. That was for your path die. Your Stealth roll succeeded with Despair.");
  });
  it("a path die: a failure marked the result and the cost", () => {
    expect(say({ ...base, success: false, tone: "despair", op: "mark", resultMarked: 1, costMarked: 1, left: 3, feature: "Guided Actions", despair: 1, focusToGM: true })).toBe(
      "You marked 2 Willpower slots | You have **3 of 6** left. You marked 1, then 1 more for Guided Actions. Your Stealth roll failed with Despair. The GM gains 1 Despair and the Focus.",
    );
  });
  it("a major critical leaves the cost out", () => {
    expect(say({ ...base, crit: "major", success: true, op: "clear", all: true, cleared: 4, costMarked: 0, left: 6, feature: "Guided Actions" })).toBe(
      "You cleared all your Willpower slots | You have **6 of 6** left. You rolled a major critical success!",
    );
  });
  it("the cost on a damage roll, when Done is pressed", () => {
    expect(say({ costMarked: 1, left: 3, max: 6, feature: "Precise Strike" })).toBe("You marked 1 Willpower slot | You have **3 of 6** left. That was for Precise Strike.");
    expect(say({ costMarked: 1, left: 0, max: 6 })).toBe("You marked your last Willpower slot | You have **0 of 6** left. That was for your path die.");
  });
  it("a Hero with no Willpower to clear is still told", () => {
    expect(say({ ...base, max: 0, success: true, tone: "balance", op: "clear", cleared: 0, left: 0 })).toBe("Your Stealth roll succeeded | You had no marked Willpower slots to clear.");
  });
  it("the count is bold and everything else is plain", () => {
    expect(sheetChangeWords({ ...base, success: true, tone: "balance", op: "clear", cleared: 1, left: 5 }).body.filter((p) => p.strong).map((p) => p.text)).toEqual(["5 of 6"]);
  });
});
