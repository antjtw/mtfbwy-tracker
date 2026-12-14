import { CAREER_GROUP, ORIGIN_GROUP } from "./data/pickInfo";
import { pathSource } from "./data/pathSource";
import { BOOKS, bookOf, SPECIES_BY_ID, type Book } from "./data/species";
import type { Hero } from "./types";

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

/** An add-on ancestral origin or kind (Hynestian, for Human) comes with its book; the ones with no book are part of the species */
export function subspeciesAllowed(speciesId: string, subspeciesId: string | undefined, enabled: ReadonlySet<string>): boolean {
  const book = SPECIES_BY_ID[speciesId]?.subspecies?.find((k) => k.id === subspeciesId)?.book;
  return !book || enabled.has(slug(book));
}

const BASE_BOOK = BOOKS[0];
const inPack = (book: string | undefined, enabled: ReadonlySet<string>) => enabled.has(slug(book || BASE_BOOK));

/** Origins, careers and paths each come from a book, so each belongs to a pack. A path's archetypes come with the path. */
export const originAllowed = (id: string, enabled: ReadonlySet<string>) => !!ORIGIN_GROUP[id] && inPack(ORIGIN_GROUP[id], enabled);
export const careerAllowed = (id: string, enabled: ReadonlySet<string>) => !!CAREER_GROUP[id] && inPack(CAREER_GROUP[id], enabled);
export const pathAllowed = (id: string, enabled: ReadonlySet<string>) => !!pathSource(id) && inPack(pathSource(id)?.book, enabled);

/**
 * What a Hero uses from packs the account doesn't have. A choice the Hero already holds in the stored copy is left alone, so a pack
 * switched off later doesn't break an existing Hero; only new choices are refused. Species has its own check.
 */
export function packProblems(hero: Hero, enabled: ReadonlySet<string>, stored?: Pick<Hero, "origin" | "career" | "path"> & { species?: Hero["species"] }): string[] {
  const out: string[] = [];
  const newOrigin = (id: string | undefined, was: (string | undefined)[]) => !!id && !was.includes(id) && !subspeciesAllowed(hero.species.id, id, enabled);
  const had = [stored?.species?.subspeciesId, stored?.species?.mixedWithId];
  if (newOrigin(hero.species.subspeciesId, had) || newOrigin(hero.species.mixedWithId, had)) out.push("That ancestral origin comes from a content pack your account doesn’t have yet");
  if (hero.origin.id && hero.origin.id !== stored?.origin.id && !originAllowed(hero.origin.id, enabled)) out.push("That origin comes from a content pack your account doesn’t have yet");
  if (hero.career.id && hero.career.id !== stored?.career.id && !careerAllowed(hero.career.id, enabled)) out.push("That career comes from a content pack your account doesn’t have yet");
  if (hero.path.id && hero.path.id !== stored?.path.id && !pathAllowed(hero.path.id, enabled)) out.push("That path comes from a content pack your account doesn’t have yet");
  return out;
}
