/**
 * Each Hero's ring colour on the map, from the Character tokens v2 designs (campaign-2 / <name> / primary).
 * Heroes missing here get the default gold ring.
 */
export const DEFAULT_RING = "#e8b84a";

const RING_BY_SLUG: Record<string, string> = {
  "a13-xa": "#e58e9e",
};

export const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const ringColour = (heroName: string) => RING_BY_SLUG[slugify(heroName)] ?? DEFAULT_RING;
