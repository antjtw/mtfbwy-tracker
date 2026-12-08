import source from "../../../content/species/species.json";

/**
 * Species text from the rulebook itself (content/species/species.json, written by `npm run species:ingest` from the Notion
 * source books). The builder reads blurbs and named features from here so the wording lives in one place; the mechanical
 * grants in species.ts are checked against it by a test.
 */
export interface SourceFeature {
  name: string;
  text: string;
}
export interface SourceSpecies {
  id: string;
  name: string;
  book: string;
  blurb: string;
  facts: Record<string, string>;
  languages: string;
  features: SourceFeature[];
  kinds: { label: string; options: { id: string; name: string; summary: string; facts?: Record<string, string>; features: SourceFeature[] }[] } | null;
  updated?: string;
  release?: string;
}

/** Builder species id → id in the source, where the two name things differently */
const ALIAS: Record<string, string> = {
  twilek: "twi-lek",
  "droid-2": "second-class-droids",
  "droid-3": "third-class-droids",
  "droid-4": "fourth-class-droids",
};

const BY_ID: Record<string, SourceSpecies> = Object.fromEntries((source.species as unknown as SourceSpecies[]).map((s) => [s.id, s]));

export const sourceFor = (builderId: string): SourceSpecies | undefined => BY_ID[ALIAS[builderId] ?? builderId];
export const SOURCE_SPECIES: readonly SourceSpecies[] = source.species as unknown as SourceSpecies[];
export const sourceAlias = (builderId: string) => ALIAS[builderId] ?? builderId;
