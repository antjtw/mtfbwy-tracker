import { CAREERS } from "./careers";
import { ORIGINS } from "./origins";

/** Species portraits, by species id: add "/species/<id>.jpg" here once the art is ready. Without one the card shows a placeholder. */
export const SPECIES_IMAGE: Record<string, string> = {};

/**
 * Which book each origin and career comes from. The origins file says the first seven are the playtest manual (the core rules)
 * and the rest come from source books it doesn't name, so those are grouped as "Source books" until each is tagged.
 * Careers aren't tagged by book yet, so they aren't grouped.
 */
const CORE_ORIGINS = new Set(["abandoned", "force-sensitive", "hardened", "jedi-initiate", "prospect", "tribal", "witchborn"]);

export const ORIGIN_GROUP: Record<string, string> = Object.fromEntries(ORIGINS.map((o) => [o.id, CORE_ORIGINS.has(o.id) ? "Core rules" : "Source books"]));
export const CAREER_GROUP: Record<string, string> = Object.fromEntries(CAREERS.map((c) => [c.id, ""]));
