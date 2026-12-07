import { CAREER_BY_ID, ORIGIN_BY_ID, PATH_BY_ID, SPECIES_BY_ID } from "./data";
import { computeHero, TIER0_KEY } from "./engine";
import { type StepKey, stepProblems } from "./steps";
import type { Hero } from "./types";

export type State = "done" | "started" | "none";

export interface Task {
  step: StepKey;
  title: string;
  state: State;
  summary: string;
  /** Tag wording when not done */
  idle: string;
}

/** What each task shows, worked out from the draft Hero */
export function tasksFor(hero: Hero): Task[] {
  const sp = SPECIES_BY_ID[hero.species.id];
  const sub = sp?.subspecies?.find((s) => s.id === hero.species.subspeciesId);
  const origin = ORIGIN_BY_ID[hero.origin.id];
  const path = PATH_BY_ID[hero.path.id];
  const arch = path?.archetypes.find((a) => a.id === hero.path.archetypeId);
  const career = CAREER_BY_ID[hero.career.id];
  const choice = (chosen: boolean, step: StepKey, summary: string) => ({
    state: (stepProblems(hero, step).length === 0 ? "done" : chosen ? "started" : "none") as State,
    summary: chosen ? summary : "None selected",
  });
  const filled = Object.values(hero.traitArray).filter((v) => v !== null).length;
  const powersNeeded = computeHero(hero).powers.extraTier0Force;
  const powersHave = Array.isArray(hero.choices[TIER0_KEY]) ? hero.choices[TIER0_KEY].length : 0;
  return [
    { step: "species", title: "Select a Species", idle: "Not selected", ...choice(!!sp, "species", [sp?.name, sub?.name].filter(Boolean).join(", ")) },
    { step: "origin", title: "Select an Origin", idle: "Not selected", ...choice(!!origin, "origin", origin?.name ?? "") },
    { step: "path", title: "Select a Path", idle: "Not selected", ...choice(!!path, "path", [path?.name, arch?.name].filter(Boolean).join(", ")) },
    { step: "career", title: "Select a Career", idle: "Not selected", ...choice(!!career, "career", career?.name ?? "") },
    {
      step: "traits",
      title: "Configure traits and bonuses",
      idle: "Not started",
      state: stepProblems(hero, "traits").length === 0 ? "done" : filled ? "started" : "none",
      summary: stepProblems(hero, "traits").length === 0 ? "Traits assigned" : filled ? `${filled} of 6 assigned` : "None selected",
    },
    ...(powersNeeded > 0
      ? [
          {
            step: "powers" as StepKey,
            title: "Select abilities",
            idle: "Not started",
            state: (stepProblems(hero, "powers").length === 0 ? "done" : powersHave ? "started" : "none") as State,
            summary: powersHave ? `${powersHave} of ${powersNeeded} chosen` : "None selected",
          },
        ]
      : []),
  ];
}

