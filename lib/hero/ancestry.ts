import { speciesOf } from "./halfHuman";
import { SPECIES_BY_ID } from "./data/species";
import type { Hero, Source } from "./types";

/** Only species whose kinds are ancestral origins (Human) can carry two worlds */
export const MIXABLE_LABEL = "Ancestral origin";

export interface Ancestry {
  /** The origin the trait increase comes from (the only one when not mixed) */
  primary?: Source;
  /** The second origin, when mixed: the proficiency or feature comes from here */
  other?: Source;
  /** What the engine applies: the primary origin, or the two combined */
  source?: Source;
  /** "Lothalite" or "Lothalite and Stewjonian", for the sheet */
  name: string;
  /** Why the mix is not allowed, if it isn't */
  problem?: string;
}

/**
 * Mixed ancestry (Allies and adversaries, "Ancestral origins"): with the GM's agreement a Hero combines two different ancestral
 * origins of the same species. The trait increase comes from one, the proficiency or feature from the other, and a language from
 * either is spoken. Everything else comes from the species. `subspeciesId` holds the trait origin, `mixedWithId` the other.
 */
export function ancestryOf(hero: Pick<Hero, "species">): Ancestry {
  const sp = speciesOf(hero.species);
  const primary = sp?.subspecies?.find((s) => s.id === hero.species.subspeciesId);
  if (!sp || !primary) return { name: "" };
  const mixedId = hero.species.mixedWithId;
  if (!mixedId) return { primary, source: primary, name: primary.name };
  if (sp.subspeciesLabel !== MIXABLE_LABEL) return { primary, source: primary, name: primary.name, problem: `${sp.name} can’t mix ancestral origins` };
  const other = sp.subspecies?.find((s) => s.id === mixedId);
  if (!other) return { primary, source: primary, name: primary.name, problem: "Choose the second ancestral origin" };
  if (other.id === primary.id) return { primary, source: primary, name: primary.name, problem: "Mixed ancestry needs two different ancestral origins" };
  const source: Source = {
    ...primary,
    name: `${primary.name} / ${other.name}`,
    grants: [...primary.grants.filter((g) => g.type === "trait_increase"), ...other.grants.filter((g) => g.type !== "trait_increase")],
    choices: [...primary.choices, ...other.choices],
  };
  return { primary, other, source, name: `${primary.name} and ${other.name}` };
}

/** The language an ancestral origin teaches, beyond the species' own */
export const ORIGIN_LANGUAGES: Record<string, string> = { ghorman: "Ghor" };
