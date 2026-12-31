import { speciesFeaturesOf, speciesOf } from "./halfHuman";
import { CAREER_BY_ID, ORIGIN_BY_ID, PATH_BY_ID, SPECIES_BY_ID } from "./data";
import { SPECIES_FEATURES, ORIGIN_FEATURES, CAREER_FEATURES } from "./data/features";
import { ancestryOf } from "./ancestry";
import { grantTags } from "./describe";
import { choiceKey, computeHero, pathKey, TIER0_KEY } from "./engine";
import { firstOpenPart } from "./parts";
import { weaponById } from "./data/itemSource";
import { chosenGear } from "./equipment";
import { type StepKey, stepProblems } from "./steps";
import type { Grant, Hero } from "./types";

export type State = "done" | "started" | "none";

export interface Task {
  step: StepKey | "levels";
  state: State;
  /** What the row is called: the thing chosen once there is one, otherwise the call to choose */
  title: string;
  /** The title is the way in to the step (nothing chosen yet) */
  titleIsLink: boolean;
  /** Stats of what was chosen, or what is still to do */
  summary: string;
  /** The link under a chosen row: "Select a different Species" */
  linkText: string;
  /** Tag wording */
  tag: string;
  /** Where the row's link goes, where it is not a builder step */
  href?: string;
  /** A second action on the row */
  action?: { id: "reset-levels"; label: string };
  /** Which page of the step to open: the first one that still needs an answer (empty for the first page) */
  part?: string;
}

const featureNames = (grants: readonly Grant[]) => grants.flatMap((g) => (g.type === "feature" ? [g.name] : []));
const unique = (xs: string[]) => [...new Set(xs.filter(Boolean))];

/** Taking levels before the Hero exists, so the adventure can begin higher up. Optional; the level-up flow does the choosing. */
function progressRow(hero: Hero): Task {
  const taken = hero.levelLog.length;
  // Levels build on the path, so the row stays locked until one is chosen
  if (stepProblems(hero, "path").length) return { step: "levels", state: "none", title: "Progress your path (Optional)", titleIsLink: false, summary: "Choose a path first", linkText: "", tag: "Locked" };
  if (!taken) return { step: "levels", state: "none", title: "Progress your path (Optional)", titleIsLink: true, summary: "Begin your adventure at a higher level", linkText: "", tag: "Not started", href: "/heroes/new/level-up" };
  const levelIssues = computeHero(hero).issues.filter((i) => i.level !== undefined);
  if (levelIssues.length) {
    return { step: "levels", state: "started", title: "Progress your path", titleIsLink: false, summary: `${levelIssues.length} ${levelIssues.length === 1 ? "choice" : "choices"} still to make`, linkText: "Finish your levels", tag: "In progress", href: "/heroes/new/level-up", action: { id: "reset-levels", label: "Start again at level 1" } };
  }
  return {
    step: "levels",
    state: "done",
    title: "Progress your path",
    titleIsLink: false,
    summary: `Starting at level ${1 + taken}`,
    linkText: taken < 11 ? "Take another level" : "Review your levels",
    tag: "Complete",
    href: "/heroes/new/level-up",
    action: { id: "reset-levels", label: "Start again at level 1" },
  };
}

/** Equipment is optional: it reads "Not started" until a weapon or armour is picked, and never blocks creating the Hero */
function equipmentRow(hero: Hero): Task {
  const w = hero.equipment?.weaponId ? weaponById(hero.equipment.weaponId) : undefined;
  const worn = chosenGear(hero.equipment);
  const a = worn.armour;
  const sh = worn.shield;
  if (w || a || sh) return { step: "equipment", state: "done", title: "Equipment", titleIsLink: false, summary: [w?.name, a?.name, sh?.name].filter(Boolean).join(", "), linkText: "Change equipment", tag: "Complete" };
  return { step: "equipment", state: "none", title: "Select equipment", titleIsLink: true, summary: "Your starter pack and tool come with your career. Pick a weapon and armour.", linkText: "", tag: "Not started" };
}

/** What each task shows, worked out from the draft Hero. A chosen row reads like the Figma: the choice, its stats, then a link to change it. */
export function tasksFor(hero: Hero): Task[] {
  const sp = speciesOf(hero.species);
  const anc = ancestryOf(hero);
  const sub = anc.source;
  const origin = ORIGIN_BY_ID[hero.origin.id];
  const path = PATH_BY_ID[hero.path.id];
  const arch = path?.archetypes.find((a) => a.id === hero.path.archetypeId);
  const career = CAREER_BY_ID[hero.career.id];

  const row = (step: StepKey, noun: string, chosen: { title: string; summary: string } | null): Task => {
    const done = stepProblems(hero, step).length === 0;
    if (!chosen) return { step, state: "none", title: `Select a ${noun}`, titleIsLink: true, summary: "None selected", linkText: "", tag: "Not selected" };
    return done
      ? { step, state: "done", title: chosen.title, titleIsLink: false, summary: chosen.summary, linkText: `Select a different ${noun}`, tag: "Complete" }
      : { step, state: "started", title: chosen.title, titleIsLink: false, summary: ((n) => `${n} ${n === 1 ? "choice" : "choices"} still to make`)(Math.max(1, stepProblems(hero, step).length)), linkText: `Finish choosing your ${noun}`, tag: "In progress", part: firstOpenPart(hero, step).key };
  };

  const traitsDone = stepProblems(hero, "traits").length === 0;
  const filled = Object.values(hero.traitArray).filter((v) => v !== null).length;
  const powersNeeded = computeHero(hero).powers.extraTier0Force;
  const powersHave = Array.isArray(hero.choices[TIER0_KEY]) ? hero.choices[TIER0_KEY].length : 0;
  const chosenSkills = path ? ((hero.choices[choiceKey(pathKey(path.id), "skills")] as string[] | undefined) ?? []) : [];

  const rows: Task[] = [
    row(
      "species",
      "Species",
      sp
        ? {
            title: sub ? `${sp.name} (${anc.name})` : sp.name,
            summary: unique([...grantTags([...sp.grants, ...(sub?.grants ?? [])], true), `Damage ${sp.threshold}`, ...speciesFeaturesOf(hero.species).map((f) => f.name)]).join(", "),
          }
        : null,
    ),
    row("origin", "Origin", origin ? { title: origin.name, summary: unique([...grantTags(origin.grants, true), ...featureNames(origin.grants), ...(ORIGIN_FEATURES[origin.id] ?? []).map((f) => f.name)]).join(", ") } : null),
    row(
      "path",
      "Path",
      path
        ? {
            title: arch ? `${path.name} (${arch.name})` : path.name,
            summary: unique([...chosenSkills, path.casting?.kind ?? (path.resource.kind === "die" ? path.resource.name : path.resource.kind === "fury" ? "Fury" : path.resource.kind === "assess" ? "Assess" : "")]).join(", "),
          }
        : null,
    ),
    row("career", "Career", career ? { title: career.name, summary: unique([...grantTags(career.grants, true), `Tool: ${career.tool}`, ...(CAREER_FEATURES[career.id] ?? []).map((f) => f.name)]).join(", ") } : null),
    traitsDone || filled
      ? {
          step: "traits",
          state: traitsDone ? "done" : "started",
          title: "Traits and bonuses",
          titleIsLink: false,
          summary: traitsDone ? "Traits assigned" : `${filled} of 6 assigned`,
          linkText: traitsDone ? "Change traits and bonuses" : "Finish configuring traits and bonuses",
          tag: traitsDone ? "Complete" : "In progress",
        }
      : { step: "traits", state: "none", title: "Configure traits and bonuses", titleIsLink: true, summary: "None selected", linkText: "", tag: "Not started" },
  ];

  if (powersNeeded > 0) {
    const done = stepProblems(hero, "powers").length === 0;
    rows.push(
      powersHave
        ? { step: "powers", state: done ? "done" : "started", title: "Abilities", titleIsLink: false, summary: `${powersHave} of ${powersNeeded} chosen`, linkText: done ? "Change abilities" : "Finish selecting abilities", tag: done ? "Complete" : "In progress" }
        : { step: "powers", state: "none", title: "Select abilities", titleIsLink: true, summary: "None selected", linkText: "", tag: "Not started" },
    );
  }
  rows.push(progressRow(hero), equipmentRow(hero));
  return rows;
}
