import { CAREERS } from "./careers";
import { ORIGINS } from "./origins";

/** Species portraits, by species id: add "/species/<id>.jpg" here once the art is ready. Without one the card shows a placeholder. */
export const SPECIES_IMAGE: Record<string, string> = {};

/**
 * Which book each origin and career comes from, from the "Included in ..." line under each entry in the source books.
 * Anything not listed here is in the core rules. Meknek, Outlaw, Criminal and Treasure Hunter are marked "XX" in the
 * source (no book chosen yet), so they sit in a book of their own under a working title.
 */
const KHARGON = "B. Clandis and V. Khargon’s Unlikely Intergalactic Collection";
const NO_BOOK = "Atlas Dahlia’s Meditations"; // working title for the book that holds these four

const ORIGIN_BOOK: Record<string, string> = {
  optimist: "Allies and adversaries",
  survivor: "Allies and adversaries",
  addict: KHARGON,
  everyman: KHARGON,
  exile: KHARGON,
  privileged: KHARGON,
};

const CAREER_BOOK: Record<string, string> = {
  droidsmith: "Allies and adversaries",
  "force-scholar": "Luthen Rael’s antiques and objects of interest",
  dj: "Luthen Rael’s antiques and objects of interest",
  gladiator: "Luthen Rael’s antiques and objects of interest",
  "jedi-wayseeker": "Beyond the Stormwall",
  labourer: KHARGON,
  ambassador: KHARGON,
  assassin: KHARGON,
  "crime-lord": KHARGON,
  engineer: KHARGON,
  "jedi-outcast": KHARGON,
  pathfinder: KHARGON,
  slicer: KHARGON,
  "pod-racer": KHARGON,
  meknek: NO_BOOK,
  outlaw: NO_BOOK,
  criminal: NO_BOOK,
  "treasure-hunter": NO_BOOK,
};

export const ORIGIN_GROUP: Record<string, string> = Object.fromEntries(ORIGINS.map((o) => [o.id, ORIGIN_BOOK[o.id] ?? "Core rules"]));
export const CAREER_GROUP: Record<string, string> = Object.fromEntries(CAREERS.map((c) => [c.id, CAREER_BOOK[c.id] ?? "Core rules"]));

const GROUP_ORDER = ["Core rules", KHARGON, "The Essential Guide to Droids", "Beyond the Stormwall", "Myths and Fables", "Allies and adversaries", "Luthen Rael’s antiques and objects of interest", NO_BOOK];

/** Core rules first, then the books in their usual order, each A to Z */
export const byBookThenName = (group: Record<string, string>) => (a: { id: string; name: string }, b: { id: string; name: string }) =>
  GROUP_ORDER.indexOf(group[a.id]) - GROUP_ORDER.indexOf(group[b.id]) || a.name.localeCompare(b.name);
