/*
 * Every title and body in the feed notifications (docs/v2/feed-notifications.md, section 5), written once.
 * An event is stored as facts, never as words, so an old entry still reads correctly and each viewer
 * gets it as "you" or "they". The server, the roll feed and the roller's own browser all use this file.
 */

export interface Part {
  text: string;
  strong?: boolean;
}
export interface Words {
  title: string;
  body: Part[];
}

/** Someone who can appear in an event. `owner` is the account that owns the Hero; adversaries and the GM have none. */
export interface Person {
  name: string;
  owner?: string | null;
}

export type Tone = "balance" | "despair";
export type CritKind = "minor" | "major" | "failure";

/** What the roll did, once it is known */
export interface Change {
  /** Willpower cleared (negative) or marked (positive), 0 for none, "all" for a major critical */
  willpower?: number | "all";
  despair?: number;
  freeMove?: boolean;
  focusToGM?: boolean;
}

export type Fact =
  // A Hero rolls. A roll is told in two steps, then said again if the player disregards it.
  | { kind: "roll_landed"; hero: Person; what: string; tone?: Tone; total?: number; crit?: CritKind; die?: number; defiant?: boolean }
  | { kind: "roll_settled"; hero: Person; what: string; tone?: Tone; total?: number; crit?: CritKind; die?: number; defiant?: boolean; success: boolean; change: Change }
  | { kind: "roll_disregarded"; hero: Person; what: string; tone?: Tone; total?: number; crit?: CritKind; die?: number; defiant?: boolean }
  | { kind: "crit_outcome"; hero: Person; roll: number }
  | { kind: "damage"; hero: Person; amount: number; weapon: string; crit?: "minor" | "major"; /** A path die's cost, marked when the player presses Done */ willpower?: number }
  | { kind: "path_die"; hero: Person; name: string; amount: number; willpower?: number }
  | { kind: "other_dice"; hero: Person; dice: string; total: number }
  // A Hero changes
  | { kind: "fury_begins"; hero: Person; willpower?: number }
  | { kind: "fury_ends"; hero: Person; why: "hit_points" | "rest" | "chose" }
  | { kind: "damage_taken"; hero: Person; slots: number; left?: number; level?: "minor" | "major" | "severe" | "massive" }
  | { kind: "willpower_marked"; hero: Person; slots: number; left?: number }
  | { kind: "willpower_cleared"; hero: Person; slots: number }
  | { kind: "healed"; hero: Person; slots: number }
  | { kind: "healed_by"; healer: Person; hero: Person; slots: number }
  | { kind: "dying"; hero: Person }
  | { kind: "dying_ends"; hero: Person; slots?: number }
  | { kind: "condition_begins"; hero: Person; condition: string }
  | { kind: "condition_ends"; hero: Person; condition: string; why?: "countdown" | "rest" | "willpower"; willpower?: number }
  | { kind: "feature_used"; hero: Person; feature: string; willpower?: number; left?: number }
  | { kind: "death_move"; hero: Person; move: string }
  // The GM or an adversary acts
  | { kind: "adversary_attack"; adversary: Person; target: Person; roll: number; hit: boolean; slots?: number }
  | { kind: "adversary_feature"; adversary: Person; feature: string; despair: number }
  | { kind: "adversary_defeated"; adversary: Person }
  | { kind: "despair_spent"; reason?: string; spent: number; left: number }
  | { kind: "despair_raised"; by: number; value: number }
  | { kind: "rest_begins"; rest: "short" | "long"; moves: number; despair: number }
  | { kind: "countdown_ended"; name: string }
  | { kind: "new_map"; place: string };

export interface Options {
  /** Use names for every Hero: one person has two Heroes in the adventure */
  names?: boolean;
}

/** "Both **7**" style text to parts: **bold** is strong */
export function parts(text: string): Part[] {
  const out: Part[] = [];
  text.split("**").forEach((t, i) => {
    if (t) out.push(i % 2 ? { text: t, strong: true } : { text: t });
  });
  return out;
}
export const plain = (w: Words) => `${w.title}${/[!?]$/.test(w.title) ? "" : "."} ${w.body.map((p) => p.text).join("")}`.trim();

const NUMBER_WORDS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const an = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");
const slots = (n: number, what: string) => `${n} ${what} slot${n === 1 ? "" : "s"}`;
const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Unarmed" is the attack's name, so it needs the word after it: "with your unarmed attack" */
const weaponWord = (weapon: string) => (/^unarmed$/i.test(weapon.trim()) ? "unarmed attack" : weapon.toLowerCase());

/** The pronouns for a subject: "{They} {their} {them}" in a template */
function say(template: string, you: boolean): string {
  return template
    .replace(/\{They\}/g, you ? "You" : "They")
    .replace(/\{they\}/g, you ? "you" : "they")
    .replace(/\{Their\}/g, you ? "Your" : "Their")
    .replace(/\{their\}/g, you ? "your" : "their")
    .replace(/\{them\}/g, you ? "you" : "them");
}

/** After "They rolled N." on the Critical failure table */
export const CRIT_FAILURE_TABLE: Record<number, string> = {
  20: "Nothing happens.",
  19: "The GM gains 1 extra Despair.",
  18: "{They} cannot use {their} weapon until {they} spend a manoeuvre to recover it.",
  17: "One ally within short range must mark 1 Willpower slot.",
  16: "{Their} armour is compromised, and {they} mark 2 Armour slots.",
  15: "{They} mark 3 more Willpower slots.",
  14: "{They} are knocked Prone and pushed one range band from {their} target.",
  13: "{They} are struck by lightning, and take deadly lightning damage for {their} level.",
  12: "{Their} next Dyad Dice roll will be with Despair, whatever {they} roll.",
  11: "{They} gain the Weakened condition.",
  10: "{They} mark 3 Hit Point slots.",
  9: "An adversary in range makes a free attack against {them} before the GM makes a move.",
  8: "{They} cannot take the Focus again for a Countdown of 6.",
  7: "{They} lose all Force powers until {their} next short rest. If {they} are not Force-sensitive, {they} gain the Frightened condition.",
  6: "{They} cannot make trigger rolls until {their} next rest.",
  5: "{They} mark 1 Willpower slot.",
  4: "The GM gains 3 extra Despair.",
  3: "{They} cannot benefit from Advantage until {their} next short rest.",
  2: "{They} fall Prone, mark 1 Hit Point slot and lose one feature card until {their} next rest.",
  1: "{They} mark 6 Willpower slots.",
};

/** Rolls on the Critical failure table that change the roller's own sheet, and which the app never changes for them */
export const NOT_DONE_FOR_YOU = new Set([1, 2, 5, 7, 10, 11, 14, 15, 16]);

/** What each condition does, as the notification says it */
export const CONDITION_BODY: Record<string, string> = {
  Frightened: "{They} have Disadvantage while the source is in sight.",
  Hidden: "{Their} attacks have Advantage.",
  Ignited: "{They} take 1d6 fire damage each time {they} take the Focus.",
  Immobilised: "{Their} speed is 0.",
  Influenced: "{They} see the influencer as an ally.",
  Ionised: "{They} are Stunned or Weakened.",
  Prone: "{Their} attacks have Disadvantage.",
  Stunned: "{They} cannot take the Focus.",
  Unconscious: "{They} cannot take the Focus.",
  Weakened: "{They} have Disadvantage, and move at half speed.",
};

export const CONDITION_ENDS_WHY = {
  countdown: "The Countdown ran out.",
  rest: "It ended with the rest.",
} as const;

/** The title and body for one event, for the person looking at it. `viewer` is the account id; null for nobody. */
export function wordsFor(fact: Fact, viewer: string | null, opts: Options = {}): Words {
  const isYou = (p: Person) => !opts.names && !!viewer && !!p.owner && p.owner === viewer;
  const w = (title: string, body = ""): Words => ({ title, body: parts(body) });

  switch (fact.kind) {
    case "roll_landed":
    case "roll_settled":
    case "roll_disregarded": {
      const you = isYou(fact.hero);
      const who = you ? "You" : fact.hero.name;
      const they = you ? "You" : "They";
      const lead = fact.crit
        ? { title: `${who} rolled ${fact.crit === "failure" ? "a critical failure" : `a ${fact.crit} critical success!`}` }
        : { title: `${who} made ${an(fact.what)} ${fact.what} roll` };
      const rolled = fact.crit ? `Both dice show **${fact.die}**` : `${they} rolled **${fact.total} with ${fact.tone === "despair" ? "Despair" : "Balance"}**${fact.defiant ? " after using Defiant" : ""}`;
      if (fact.kind === "roll_landed") return w(lead.title, `${rolled}.`);
      if (fact.kind === "roll_disregarded") return w(lead.title, fact.crit ? `${rolled}. ${they} disregarded the roll.` : `${rolled}, then disregarded it.`);

      const c = fact.change;
      const wp = c.willpower;
      const gm: string[] = [];
      if (c.despair) gm.push(`${c.despair} Despair`);
      if (c.freeMove) gm.push("a free move");
      if (c.despair && c.focusToGM) gm.push("the Focus");
      const gmSentence = gm.length ? ` The GM gains ${gm.join(" and ")}.` : c.focusToGM ? " The Focus shifts to the GM." : "";
      if (fact.crit === "minor" || fact.crit === "major") {
        const cleared = wp === "all" ? ` ${they} cleared all ${you ? "your" : "their"} Willpower slots.` : typeof wp === "number" && wp < 0 ? ` ${they} cleared ${slots(-wp, "Willpower")}.` : "";
        return w(lead.title, `${rolled}.${cleared}`);
      }
      if (fact.crit === "failure") {
        const marked = typeof wp === "number" && wp > 0 ? ` ${they} marked ${slots(wp, "Willpower")}.` : "";
        return w(lead.title, `${rolled}.${marked}${gmSentence}`);
      }
      const verdict = fact.success ? "succeeded" : "failed";
      const what = typeof wp === "number" && wp < 0 ? `, clearing ${slots(-wp, "Willpower")}` : typeof wp === "number" && wp > 0 ? `, marking ${slots(wp, "Willpower")}` : "";
      return w(lead.title, `${rolled} and ${verdict}${what}.${gmSentence}`);
    }
    case "crit_outcome": {
      const you = isYou(fact.hero);
      // The app rolls the d20 but never makes the change, so your own words say so
      const undone = you && NOT_DONE_FOR_YOU.has(fact.roll) ? " This is not done for you." : "";
      return w(`${you ? "You" : fact.hero.name} rolled on the Critical failure table`, `${you ? "You" : "They"} rolled **${fact.roll}**. ${say(CRIT_FAILURE_TABLE[fact.roll] ?? "", you)}${undone}`.trim());
    }
    case "damage": {
      const you = isYou(fact.hero);
      const on = (fact.crit ? `, on a ${fact.crit} critical` : "") + (fact.willpower ? `, marking ${slots(fact.willpower, "Willpower")}` : "");
      return w(`${you ? "You" : fact.hero.name} made a damage roll`, `${you ? "You" : "They"} rolled **${fact.amount} damage** with ${you ? "your" : "their"} ${weaponWord(fact.weapon)}${on}.`);
    }
    case "path_die": {
      const you = isYou(fact.hero);
      const cost = fact.willpower ? `, marking ${slots(fact.willpower, "Willpower")}` : "";
      return w(`${you ? "You" : fact.hero.name} rolled ${you ? "your" : "their"} ${fact.name} die`, `${you ? "You" : "They"} rolled **${fact.amount}**${cost}.`);
    }
    case "other_dice":
      return w(`${isYou(fact.hero) ? "You" : fact.hero.name} rolled ${fact.dice}`, `The total is **${fact.total}**.`);

    case "fury_begins": {
      const you = isYou(fact.hero);
      return w(you ? "You have entered Fury!" : `${fact.hero.name} has entered Fury!`, fact.willpower ? `${you ? "You" : "They"} marked ${slots(fact.willpower, "Willpower")}.` : "");
    }
    case "fury_ends": {
      const you = isYou(fact.hero);
      const why = { hit_points: `${you ? "You" : "They"} marked ${you ? "your" : "their"} last Hit Point slot.`, rest: "It ended with the rest.", chose: `${you ? "You" : "They"} chose to end it.` }[fact.why];
      return w(you ? "Your Fury has ended" : `${fact.hero.name}’s Fury has ended`, why);
    }
    case "damage_taken": {
      const you = isYou(fact.hero);
      const left = fact.left === undefined ? "" : ` ${you ? "You" : "They"} have ${fact.left} left.`;
      return w(`${you ? "You" : fact.hero.name} took ${fact.level ? `${fact.level} ` : ""}damage`, `${you ? "You" : "They"} marked **${slots(fact.slots, "Hit Point")}**.${left}`);
    }
    case "willpower_marked": {
      const you = isYou(fact.hero);
      const left = fact.left === undefined ? "" : ` ${you ? "You" : "They"} have ${fact.left} left.`;
      return w(`${you ? "You" : fact.hero.name} marked Willpower`, `${you ? "You" : "They"} marked **${slots(fact.slots, "Willpower")}**.${left}`);
    }
    case "willpower_cleared": {
      const you = isYou(fact.hero);
      return w(`${you ? "You" : fact.hero.name} cleared Willpower`, `${you ? "You" : "They"} cleared **${slots(fact.slots, "Willpower")}**.`);
    }
    case "healed": {
      const you = isYou(fact.hero);
      return w(`${you ? "You" : fact.hero.name} recovered`, `${you ? "You" : "They"} cleared **${slots(fact.slots, "Hit Point")}**.`);
    }
    case "healed_by": {
      const target = isYou(fact.hero);
      const healer = isYou(fact.healer);
      const title = `${healer ? "You" : fact.healer.name} healed ${target ? "you" : fact.hero.name}`;
      return w(title, `${target ? "You" : fact.hero.name} cleared **${slots(fact.slots, "Hit Point")}**.`);
    }
    case "dying": {
      const you = isYou(fact.hero);
      return w(you ? "You are Dying" : `${fact.hero.name} is Dying`, `${you ? "You" : "They"} marked ${you ? "your" : "their"} last Hit Point slot.`);
    }
    case "dying_ends": {
      const you = isYou(fact.hero);
      return w(you ? "You are no longer Dying" : `${fact.hero.name} is no longer Dying`, fact.slots ? `${you ? "You" : "They"} cleared ${slots(fact.slots, "Hit Point")}.` : "");
    }
    case "condition_begins": {
      const you = isYou(fact.hero);
      return w(you ? `You are ${fact.condition}` : `${fact.hero.name} is ${fact.condition}`, say(CONDITION_BODY[fact.condition] ?? "", you));
    }
    case "condition_ends": {
      const you = isYou(fact.hero);
      const why = !fact.why ? "" : fact.why === "willpower" ? `${you ? "You" : "They"} marked ${slots(fact.willpower ?? 1, "Willpower")}.` : CONDITION_ENDS_WHY[fact.why];
      return w(you ? `You are no longer ${fact.condition}` : `${fact.hero.name} is no longer ${fact.condition}`, why);
    }
    case "feature_used": {
      const you = isYou(fact.hero);
      const body = fact.left !== undefined ? `${you ? "You" : "They"} have ${fact.left} use${fact.left === 1 ? "" : "s"} left.` : fact.willpower ? `${you ? "You" : "They"} marked ${slots(fact.willpower, "Willpower")}.` : "";
      return w(`${you ? "You" : fact.hero.name} used ${fact.feature}`, body);
    }
    case "death_move": {
      const you = isYou(fact.hero);
      return w(`${you ? "You" : fact.hero.name} made a death move`, `${you ? "You" : "They"} chose **${fact.move}**.`);
    }

    case "adversary_attack": {
      const you = isYou(fact.target);
      const title = `${fact.adversary.name} attacked ${you ? "you" : fact.target.name}`;
      const marked = fact.hit && fact.slots ? ` ${you ? "You" : fact.target.name} marked ${slots(fact.slots, "Hit Point")}.` : "";
      return w(title, `They rolled **${fact.roll}** and ${fact.hit ? "hit" : "missed"}.${marked}`);
    }
    case "adversary_feature":
      return w(`${fact.adversary.name} used ${fact.feature}`, `The GM spent **${fact.despair} Despair**.`);
    case "adversary_defeated":
      return w(`${fact.adversary.name} is defeated`, "They have no Hit Point slots left.");
    case "despair_spent":
      return fact.reason
        ? w(`The GM ${fact.reason}`, `They spent **${fact.spent} Despair**. They have ${fact.left} left.`)
        : w(`The GM spent ${fact.spent} Despair`, `They have **${fact.left} Despair** left.`);
    case "despair_raised":
      return w(`The GM gained ${fact.by} Despair`, `They have **${fact.value} Despair**.`);
    case "rest_begins":
      return w(`The GM started ${an(fact.rest)} ${fact.rest} rest`, `Each Hero can choose ${NUMBER_WORDS[fact.moves] ?? fact.moves} moves. The GM gains **${fact.despair} Despair**.`);
    case "countdown_ended":
      return w("A Countdown has ended", `**${sentenceCase(fact.name)}** ran out.`);
    case "new_map":
      return w("The GM opened a new map", `The group is at **${fact.place}**.`);
  }
}

/**
 * What a roll did to the roller's own sheet (section 5, "What a roll did to your sheet"). Only the roller reads it.
 * The numbers are what the saved change really was, from `applyWillpower`, never worked out again from the dice.
 */
export interface SheetChange {
  /** The roll's name: "Stealth", "attack", "Strength saving". Left out for a path die's cost marked on its own when Done is pressed on damage. */
  what?: string;
  success?: boolean;
  tone?: Tone;
  crit?: CritKind;
  /** What the result itself does to Willpower: clear, mark or leave alone */
  op?: "clear" | "mark" | "none";
  /** Slots the result really cleared, and really marked */
  cleared?: number;
  resultMarked?: number;
  /** Slots the path die's cost really marked */
  costMarked?: number;
  /** A major critical: everything was cleared, and the cost with it */
  all?: boolean;
  /** Slots marked now, and the most the Hero has */
  left: number;
  max: number;
  /** What the cost was for. Without a name: "your path die". */
  feature?: string;
  despair?: number;
  freeMove?: boolean;
  focusToGM?: boolean;
}

export function sheetChangeWords(c: SheetChange): Words {
  const w = (title: string, body: string): Words => ({ title, body: parts(body) });
  const wp = (n: number) => slots(n, "Willpower");
  const cleared = c.cleared ?? 0;
  const rm = c.resultMarked ?? 0;
  const cost = c.costMarked ?? 0;
  const count = `You have **${c.left} of ${c.max}** left.`;
  const marking = (n: number) => (c.left === 0 ? (n === 1 ? "You marked your last Willpower slot" : `You marked your last ${n} Willpower slots`) : `You marked ${wp(n)}`);
  const forWhat = `for ${c.feature ?? "your path die"}`;

  // What the GM gains, as everyone else reads it
  const gm: string[] = [];
  if (c.despair) gm.push(`${c.despair} Despair`);
  if (c.freeMove) gm.push("a free move");
  if (c.despair && c.focusToGM) gm.push("the Focus");
  const gmSentence = gm.length ? ` The GM gains ${gm.join(" and ")}.` : c.focusToGM ? " The Focus shifts to the GM." : "";

  // A path die's cost on its own, marked when Done is pressed on a damage roll
  if (!c.what) return w(marking(cost), `${count} That was ${forWhat}.`);

  const how = c.crit === "minor" || c.crit === "major" ? `You rolled a ${c.crit} critical success!` : c.crit === "failure" ? "You rolled a critical failure" : `Your ${c.what} roll ${c.success ? "succeeded" : "failed"}`;
  const tail = `${how}${/[!?]$/.test(how) ? "" : "."}`;
  const rolled = c.crit ? tail : `${how} with ${c.tone === "despair" ? "Despair" : "Balance"}.`;

  if (!cleared && !rm && !cost) {
    // Never silent: the title says how the roll went, the body says why nothing changed
    const why = c.op === "clear" ? "You had no marked Willpower slots to clear." : c.op === "mark" ? "You had no Willpower slots left to mark." : "Your Willpower has not changed.";
    return w(how, `${why}${gmSentence}`);
  }
  if (c.all && cleared) return w("You cleared all your Willpower slots", `${count} ${rolled}${gmSentence}`);

  if (!cost) return w(cleared ? `You cleared ${wp(cleared)}` : marking(rm), `${count} ${rolled}${gmSentence}`);
  if (!cleared && !rm) return w(marking(cost), `${count} That was ${forWhat}. ${rolled}${gmSentence}`);

  // The result and the cost both changed it. The app saves one number, so say both.
  const net = cleared - rm - cost;
  if (cleared && net === 0) return w(how, `You cleared ${wp(cleared)}, then marked ${cost} ${forWhat}.${gmSentence}`);
  const both = cleared ? `You cleared ${cleared}, then marked ${cost} ${forWhat}.` : `You marked ${rm}, then ${cost} more ${forWhat}.`;
  return w(net > 0 ? `You cleared ${wp(net)}` : marking(-net), `${count} ${both} ${rolled}${gmSentence}`);
}
