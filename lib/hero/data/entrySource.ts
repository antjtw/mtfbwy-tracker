import source from "../../../content/entries/entries.json";

/**
 * Origins and careers as the rulebook writes them (content/entries/entries.json, written by `npm run entries:ingest`).
 * The builder reads blurbs, ability wording and the book each comes from here.
 */
export interface SourceEntry {
  id: string;
  kind: "origin" | "career";
  name: string;
  /** The book it says it is included in; empty where the source has not chosen one yet ("XX") */
  book: string;
  blurb: string;
  features: { name: string; text: string }[];
  updated?: string;
  release?: string;
}

export const SOURCE_ENTRIES = source.entries as unknown as SourceEntry[];
export const originSource = (id: string) => SOURCE_ENTRIES.find((e) => e.kind === "origin" && e.id === id);
export const careerSource = (id: string) => SOURCE_ENTRIES.find((e) => e.kind === "career" && e.id === id);

/** House typography for text read from the rulebook: curly apostrophes, and no spaced dash running a sentence on */
export const house = (t: string) => t.replace(/(\w)'(\w)/g, "$1’$2").replace(/\s—\s/g, ", ");

/** Lines shown elsewhere in the builder (as proficiencies, equipment or trait increases), so not repeated as abilities */
export const SHOWN_ELSEWHERE = /^(starting equipment|proficienc(y|ies)|trait increases?|force abilities|magick abilities)$/i;
