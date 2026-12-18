/**
 * Each Hero's ring colour on the map, from the Character tokens v2 designs (campaign-2 / <name> / primary).
 * Heroes missing here get the default gold ring (the Heroes with no token design yet, and Sebastian Quickfin, whose ring colour I could not read).
 */
export const DEFAULT_RING = "#e8b84a";

const RING_BY_SLUG: Record<string, string> = {
  "a13-xa": "#e58e9e",
  "ashira-taal": "#b8860d",
  "bingus-kaar": "#b7a995",
  "biz-ube-hurley": "#94c7d1",
  "dia-tarkona": "#5260e0",
  "drassk-the-endurer": "#b8860c",
  "ecco": "#f7e0ab",
  "fenrir": "#8ab5ea",
  "fubbroonfal": "#cd945c",
  "gadge-millet": "#5cab92",
  "ji-toh-codox": "#b1dee8",
  "kainard-plusttr": "#5260e0",
  "kevmo-jareni": "#a12121",
  "kirk-dickson": "#94c7d1",
  "lucky-calder": "#b8860c",
  "ras-mithra": "#b3e2dd",
  "rodneh-cheekoo": "#94c7d1",
  "rue-dahlia": "#de8b62",
  "tabitha-topaz": "#d2872c",
  "tholo-endin": "#5e819f",
  "tim": "#94c7d1",
  "tristan-topaz": "#d2872c",
  "vesh-caldrin": "#b8860c",
  "vomdek-vus": "#5260e0",
};

export const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const ringColour = (heroName: string) => RING_BY_SLUG[slugify(heroName)] ?? DEFAULT_RING;
