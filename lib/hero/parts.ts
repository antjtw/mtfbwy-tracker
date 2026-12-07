import { CAREER_BY_ID, ORIGIN_BY_ID, SPECIES_BY_ID } from "./data";
import { careerKey, originKey, speciesKey, subspeciesKey } from "./engine";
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
  | { key: string; kind: "choice"; sourceKey: string; choice: Choice; from: string };

const PICK: Part = { key: "pick", kind: "pick" };

const choiceParts = (prefix: string, sourceKey: string, from: string, choices: readonly Choice[]): Part[] =>
  choices.map((choice) => ({ key: `${prefix}-${choice.id}`, kind: "choice" as const, sourceKey, choice, from }));

/** The pages a step is made of, given what has been chosen so far. Steps with a single page return just the first. */
export function partsFor(hero: Hero, step: StepKey): Part[] {
  if (step === "species") {
    const sp = SPECIES_BY_ID[hero.species.id];
    if (!sp) return [PICK];
    const sub = sp.subspecies?.find((s) => s.id === hero.species.subspeciesId);
    return [
      PICK,
      ...(sp.subspecies ? [{ key: "kind", kind: "kind" } as Part] : []),
      ...choiceParts("s", speciesKey(sp.id), sp.name, sp.choices),
      ...(sub ? choiceParts("k", subspeciesKey(sp.id, sub.id), sub.name, sub.choices) : []),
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
  return [PICK];
}

/** What's missing on this one page: the thing it asks for, not the whole step */
export function partProblems(hero: Hero, step: StepKey, part: Part): string[] {
  if (part.kind === "choice") return choiceProblems(hero, part.sourceKey, [part.choice]);
  if (part.kind === "kind") {
    const sp = SPECIES_BY_ID[hero.species.id];
    return sp?.subspecies?.some((s) => s.id === hero.species.subspeciesId) ? [] : [`Choose ${(sp?.subspeciesLabel ?? "a kind").toLowerCase()}`];
  }
  if (step === "species") return SPECIES_BY_ID[hero.species.id] ? [] : ["Choose a species"];
  if (step === "origin") return ORIGIN_BY_ID[hero.origin.id] ? [] : ["Choose an origin"];
  if (step === "career") return CAREER_BY_ID[hero.career.id] ? [] : ["Choose a career"];
  return stepProblems(hero, step);
}

/** The first page of a step that still needs something, so "finish choosing" lands where the gap is */
export function firstOpenPart(hero: Hero, step: StepKey): Part {
  const parts = partsFor(hero, step);
  return parts.find((p) => partProblems(hero, step, p).length > 0) ?? parts[0];
}

/** Heading and lead line for a page */
export function partCopy(part: Part, hero: Hero, step: StepKey): { title: string; lede: string } | null {
  if (part.kind === "kind") {
    const sp = SPECIES_BY_ID[hero.species.id];
    const label = (sp?.subspeciesLabel ?? "kind").toLowerCase();
    return { title: `Select your ${label}`, lede: `Which kind of ${sp?.name ?? "species"} are you?` };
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
