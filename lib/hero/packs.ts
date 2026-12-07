import { BOOKS, bookOf, SPECIES_BY_ID, type Book } from "./data/species";

/** A content pack: the base rules, or an add-on source book. Which packs an account has is set by an admin. */
export interface Pack {
  id: string;
  name: string;
  base: boolean;
}

const slug = (n: string) => n.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Same order as the species list: the base rules first, then each add-on book */
export const PACKS: readonly Pack[] = BOOKS.map((name, i) => ({ id: slug(name), name, base: i === 0 }));
export const PACK_IDS: ReadonlySet<string> = new Set(PACKS.map((p) => p.id));
export const BASE_PACK = PACKS[0].id;

export const packOfBook = (book: Book): string => slug(book);

/** The packs an account has on: the base rules always, plus every add-on switched on for it */
export function enabledPacks(overrides: Readonly<Record<string, boolean>>): Set<string> {
  const on = new Set<string>([BASE_PACK]);
  for (const [id, enabled] of Object.entries(overrides)) if (enabled && PACK_IDS.has(id)) on.add(id);
  return on;
}

/** Whether a species comes from a pack the account has. Unknown species are refused. */
export function speciesAllowed(speciesId: string, enabled: ReadonlySet<string>): boolean {
  const s = SPECIES_BY_ID[speciesId];
  return !!s && enabled.has(packOfBook(bookOf(s)));
}
