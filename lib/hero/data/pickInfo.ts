import { CAREERS } from "./careers";
import { ORIGINS } from "./origins";

/** Species portraits, by species id: add "/species/<id>.jpg" here once the art is ready. Without one the card shows a placeholder. */
export const SPECIES_IMAGE: Record<string, string> = {};

/**
 * Which book each origin and career comes from: the "Included in ..." line under each entry in the rulebook
 * (content/entries/entries.json). Meknek, Outlaw, Criminal and Treasure Hunter are marked "XX" there (no book chosen yet),
 * so they sit in a book of their own under a working title until one is.
 */
import { careerSource, originSource } from "./entrySource";

const KHARGON = "B. Clandis and V. Khargon’s Unlikely Intergalactic Collection";
import { BOOKS } from "./species";
const NO_BOOK = BOOKS[BOOKS.length - 1]; // the working-title book that holds the careers with no book yet

export const ORIGIN_GROUP: Record<string, string> = Object.fromEntries(ORIGINS.map((o) => [o.id, originSource(o.id)?.book || "Core rules"]));
export const CAREER_GROUP: Record<string, string> = Object.fromEntries(CAREERS.map((c) => [c.id, careerSource(c.id) ? careerSource(c.id)!.book || NO_BOOK : "Core rules"]));

const GROUP_ORDER = ["Core rules", KHARGON, "The Essential Guide to Droids", "Beyond the Stormwall", "Myths and Fables", "Allies and adversaries", "Luthen Rael’s antiques and objects of interest", NO_BOOK];

/** Core rules first, then the books in their usual order, each A to Z */
export const byBookThenName = (group: Record<string, string>) => (a: { id: string; name: string }, b: { id: string; name: string }) =>
  GROUP_ORDER.indexOf(group[a.id]) - GROUP_ORDER.indexOf(group[b.id]) || a.name.localeCompare(b.name);
