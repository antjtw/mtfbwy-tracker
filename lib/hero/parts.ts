import { speciesOf } from "./halfHuman";
import { CAREER_BY_ID, ORIGIN_BY_ID, PATH_BY_ID, SPECIES_BY_ID } from "./data";
import { ancestryOf } from "./ancestry";
import { halfHumanProblems, isHalfHuman } from "./halfHuman";
import { careerKey, choiceKey, originKey, pathKey, speciesKey, subspeciesKey } from "./engine";
import { choiceProblems, stepProblems, type StepKey } from "./steps";
import { isLanguageChoice } from "./data/languages";
import type { Choice, Hero } from "./types";

/**
 * One decision per page. Choosing a species, origin or career is a short run of pages: the choice itself, then its kind
 * (if it has one), then each further decision it asks for (a skill, a trait, a language) on a page of its own.
 */
export type Part =
  | { key: "pick"; kind: "pick" }
  | { key: "kind"; kind: "kind" }
  /** Half-human only: the other parent's species, which of its increases moves, and any feature the GM removes */
  | { key: "otherhalf"; kind: "otherhalf" }
  | { key: "archetype"; kind: "archetype" }
  | { key: "pathskills"; kind: "pathskills" }
  | { key: string; kind: "choice"; sourceKey: string; choice: Choice; from: string }
  /** Several languages asked for together: tick up to n from the list (a Pantoran's two, a droid's five) */
  | { key: string; kind: "languages"; sourceKey: string; choices: Choice[]; from: string; n: number };

const PICK: Part = { key: "pick", kind: "pick" };

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** How many languages a choice asks for when it is a list of them ("Five extra languages"), or 0 when it is not */
export function languageCountOf(c: Choice): number {
  if (c.kind !== "text" || c.id !== "languages") return 0;
  const m = c.label.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/i);
  return m ? NUMBER_WORDS[m[1].toLowerCase()] : 2;
}

/** One page per choice, except that language choices which belong together share a page: they are several picks from one list */
const choiceParts = (prefix: string, sourceKey: string, from: string, choices: readonly Choice[]): Part[] => {
  const out: Part[] = [];
  for (let i = 0; i < choices.length; i++) {
    const c = choices[i];
    if (c.kind === "text" && isLanguageChoice(c.id)) {
      const group: Choice[] = [c];
      while (i + 1 < choices.length && choices[i + 1].kind === "text" && isLanguageChoice(choices[i + 1].id)) group.push(choices[++i]);
      if (group.length > 1) {
        out.push({ key: `${prefix}-languages`, kind: "languages", sourceKey, choices: group, from, n: group.length });
        continue;
      }
    }
    const many = languageCountOf(c);
    if (many > 0) out.push({ key: `${prefix}-${c.id}`, kind: "languages", sourceKey, choices: [c], from, n: many });
    else out.push({ key: `${prefix}-${c.id}`, kind: "choice", sourceKey, choice: c, from });
  }
  return out;
};

/** The pages a step is made of, given what has been chosen so far. Steps with a single page return just the first. */
export function partsFor(hero: Hero, step: StepKey): Part[] {
  if (step === "species") {
    const sp = speciesOf(hero.species);
    if (!sp) return [PICK];
    const anc = ancestryOf(hero);
    const sub = anc.source;
    return [
      PICK,
      ...(isHalfHuman(hero.species) ? [{ key: "otherhalf", kind: "otherhalf" } as Part] : []),
      ...(sp.subspecies ? [{ key: "kind", kind: "kind" } as Part] : []),
      ...choiceParts("s", speciesKey(sp.id), sp.name, sp.choices),
      ...(sub && anc.primary ? choiceParts("k", subspeciesKey(sp.id, anc.primary.id), sub.name, sub.choices) : []),
    ];
  }
  if (step === "origin") {
    const o = ORIGIN_BY_ID[hero.origin.id];
    return o ? [PICK, ...choiceParts("c", originKey(o.id), o.name, o.choices)] : [PICK];
  }
  if (step === "career") {
    const c = CAREER_BY_ID[hero.career.id];
    return c ? [PICK, ...choiceParts("c", careerKey(c.id), c.name, c.choices)] : [PICK];
  }
  if (step === "path") {
    const path = PATH_BY_ID[hero.path.id];
    return path ? [PICK, { key: "archetype", kind: "archetype" }, { key: "pathskills", kind: "pathskills" }] : [PICK];
  }
  return [PICK];
}

/** What's missing on this one page: the thing it asks for, not the whole step */
export function partProblems(hero: Hero, step: StepKey, part: Part): string[] {
  if (part.kind === "choice") return choiceProblems(hero, part.sourceKey, [part.choice]);
  if (part.kind === "languages") return []; // languages are optional: fewer than the most is fine
  if (part.kind === "archetype") {
    const path = PATH_BY_ID[hero.path.id];
    return path?.archetypes.some((a) => a.id === hero.path.archetypeId && !a.locked) ? [] : ["Choose an archetype"];
  }
  if (part.kind === "pathskills") {
    const path = PATH_BY_ID[hero.path.id];
    const chosen = path ? [hero.choices[choiceKey(pathKey(path.id), "skills")]].flat().filter(Boolean) : [];
    return chosen.length === 2 ? [] : [`Choose 2 skills (you have ${chosen.length})`];
  }
  if (part.kind === "otherhalf") return halfHumanProblems(hero.species);
  if (part.kind === "kind") {
    const sp = speciesOf(hero.species);
    const anc = ancestryOf(hero);
    if (!anc.primary) return [`Choose ${(sp?.subspeciesLabel ?? "a kind").toLowerCase()}`];
    return anc.problem ? [anc.problem] : [];
  }
  if (step === "species") return speciesOf(hero.species) ? [] : ["Choose a species"];
  if (step === "origin") return ORIGIN_BY_ID[hero.origin.id] ? [] : ["Choose an origin"];
  if (step === "career") return CAREER_BY_ID[hero.career.id] ? [] : ["Choose a career"];
  if (step === "path") return PATH_BY_ID[hero.path.id] ? [] : ["Choose a path"];
  return stepProblems(hero, step);
}

/** The first page of a step that still needs something, so "finish choosing" lands where the gap is */
export function firstOpenPart(hero: Hero, step: StepKey): Part {
  const parts = partsFor(hero, step);
  return parts.find((p) => partProblems(hero, step, p).length > 0) ?? parts[0];
}

/** Heading and lead line for a page */
export function partCopy(part: Part, hero: Hero, step: StepKey): { title: string; lede: string } | null {
  if (part.kind === "otherhalf") return { title: "Select the other half", lede: "Which species is your non-Human parent?" };
  if (part.kind === "kind") {
    const sp = speciesOf(hero.species);
    const label = (sp?.subspeciesLabel ?? "kind").toLowerCase();
    return { title: `Select your ${label}`, lede: `Which kind of ${sp?.name ?? "species"} are you?` };
  }
  if (part.kind === "archetype") {
    const path = PATH_BY_ID[hero.path.id];
    return { title: "Select an archetype", lede: `Which kind of ${path?.name ?? "path"} are you?` };
  }
  if (part.kind === "pathskills") {
    const path = PATH_BY_ID[hero.path.id];
    return { title: "Choose 2 skills", lede: `${path?.name ?? "Your path"} gives you proficiency in two of these skills.` };
  }
  if (part.kind === "languages") {
    return { title: `Add ${part.n} languages`, lede: `${part.from} lets you learn ${part.n} more languages. Tick up to ${part.n} from the list, or add your own.` };
  }
  if (part.kind !== "choice") return null;
  const c = part.choice;
  const lower = c.label.charAt(0).toLowerCase() + c.label.slice(1);
  switch (c.kind) {
    case "skill":
      return c.n === 1
        ? { title: "Choose a skill", lede: `${part.from} gives you proficiency in one skill. Which will it be?` }
        : { title: `Choose ${c.n} skills`, lede: `${part.from} gives you proficiency in ${c.n} skills. Choose ${c.n}.` };
    case "trait":
      return { title: "Choose a trait to raise", lede: `${part.from} raises one trait by +${c.amount}. Which one?` };
    case "bundle":
      return { title: `Choose ${lower}`, lede: `${part.from} lets you pick one of these.` };
    case "text":
      if (isLanguageChoice(c.id)) {
        const title = /understand/i.test(c.label) ? "Add a language you understand" : /first/i.test(c.label) ? "Add your first language" : /second/i.test(c.label) ? "Add your second language" : "Add a language";
        return { title, lede: `${part.from} lets you learn another language. Choose one from the list, or add your own.` };
      }
      return { title: `Add ${lower}`, lede: `${part.from} asks for this. You can change it later.` };
  }
  void step;
  return null;
}
