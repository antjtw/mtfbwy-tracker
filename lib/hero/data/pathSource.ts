import source from "../../../content/paths/paths.json";

/**
 * Paths and archetypes as the rulebook writes them (content/paths/paths.json, written by `npm run paths:ingest` from
 * "Shadows & Light: A Book of Paths"). The builder reads blurbs and archetype ability text from here.
 */
export interface SourceArchetype {
  id: string;
  name: string;
  /** False for archetypes marked "Unavailable for Beta Pre-Release" */
  available: boolean;
  blurb: string;
  features: { name: string; level: 1 | 5 | 9; text: string }[];
}
export interface SourcePath {
  id: string;
  name: string;
  blurb: string;
  /** "skill proficiencies: Choose 2 from ...", "saving roll proficiencies: ...", and so on */
  bonuses: string[];
  sections: { title: string; text: string }[];
  archetypes: SourceArchetype[];
  book: string;
}

export const SOURCE_PATHS = source.paths as unknown as SourcePath[];
export const pathSource = (id: string) => SOURCE_PATHS.find((p) => p.id === id);
export const archetypeSource = (pathId: string, archetypeId: string) => pathSource(pathId)?.archetypes.find((a) => a.id === archetypeId);
