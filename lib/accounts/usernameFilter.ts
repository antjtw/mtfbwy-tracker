/*
 * Which usernames we won't allow: names that pass for staff or the game itself, and offensive ones in several languages.
 *
 * No list is complete, and a blunt one blocks innocent names (the "Scunthorpe problem"), so this is built to be careful rather
 * than clever. The name is flattened first (lower case, accents and look-alike letters folded, numbers and symbols read as the
 * letters they imitate, separators and repeated letters removed). Then:
 *  - a STRONG term blocks the name if it appears anywhere in it (long or unmistakable words);
 *  - a WHOLE term blocks it only when it is a whole part of the name (so "cockpit" and "classic" are fine, "big.cock" is not).
 * Anything that slips through is for an admin to rename or suspend. The lists are plain data so they are easy to extend.
 */

/** Names that would pass for staff, the game or the site */
const RESERVED = ["admin", "administrator", "moderator", "mod", "gm", "gamesmaster", "gamemaster", "staff", "support", "system", "root", "official", "mtfbwy", "mtfbwyrpg", "owner", "help", "null", "undefined", "anonymous", "everyone", "here", "lucasfilm", "disney"];

/** Appear anywhere in the flattened name. Only words that don't turn up inside ordinary ones (no "nique": Monique, unique). */
const STRONG = [
  // English
  "fuck", "shit", "bitch", "bastard", "asshole", "arsehole", "wanker", "nigger", "nigga", "faggot", "wetback", "tranny", "paedo", "pedophile", "paedophile", "whore", "motherfucker", "bollocks", "dickhead", "hitler", "heilhitler", "genocide",
  // Spanish and Portuguese
  "mierda", "joder", "cabron", "pendejo", "gilipollas", "caralho", "buceta", "merda", "filhodaputa", "hijodeputa", "maricon",
  // French
  "merde", "putain", "connard", "connasse", "salope", "encule", "bougnoule",
  // German
  "scheisse", "scheiss", "arschloch", "fotze", "hurensohn", "wichser", "schlampe", "kanake", "judensau",
  // Italian
  "cazzo", "vaffanculo", "stronzo", "puttana", "frocio",
  // Dutch
  "klootzak", "kanker", "flikker",
  // Russian, Polish, Turkish, Arabic and Hindi (Latin spellings)
  "blyat", "blyad", "pizda", "mudak", "pidor", "kurwa", "pierdol", "chuj", "jebac", "orospu", "sikik", "amcik", "gotveren", "pezevenk", "madarchod", "behenchod", "chutiya", "bhosdi", "kutta", "sharmouta", "ibnelsharmouta",
];

/**
 * Block only as a whole part of the name (the flattened name, or a piece split at dots, hyphens, underscores, digits or capitals).
 * Words that are also part of innocent ones: cunt (Scunthorpe), rapist (therapist), nique (Monique), slut (Slutsky), puta (computable).
 */
const WHOLE = ["cunt", "twat", "slut", "rapist", "rape", "ass", "arse", "cock", "dick", "cum", "tits", "pussy", "prick", "piss", "fag", "dyke", "spic", "paki", "coon", "gook", "kike", "chink", "retard", "nazi", "porn", "sex", "anal", "dildo", "penis", "vagina", "boner", "puta", "puto", "marica", "pute", "nique", "pedale", "negre", "neger", "negro", "figa", "foda", "viado", "fick", "tering", "hoer", "kuss", "suka", "huy", "xuy", "amk", "harami", "yarak"];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g", "@": "a", "$": "s", "!": "i", "+": "t", "€": "e", "£": "l", "|": "l" };

/** Lower case, accents off, look-alikes folded; keeps letters only */
export function flatten(raw: string, squash = false): string {
  const base = raw
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[Ѐ-ӿ]/g, (c) => CYRILLIC[c] ?? c) // Cyrillic letters read as their Latin look-alikes
    .split("")
    .map((c) => LEET[c] ?? c)
    .join("")
    .replace(/[^a-z]/g, "");
  // "fuuuck" is "fuck": three or more of a letter become one. (Pairs stay: "ass" must not turn into "as".)
  const plain = base.replace(/(.)\1{2,}/g, "$1");
  return squash ? plain.replace(/(.)\1/g, "$1") : plain;
}

const CYRILLIC: Record<string, string> = { а: "a", в: "b", е: "e", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", х: "x", і: "i", ѕ: "s", ј: "j", ё: "e", и: "i", б: "b", д: "d", п: "p", з: "z", л: "l", г: "g", ч: "ch", ш: "sh", я: "ya", ю: "yu", ы: "i", ь: "", ъ: "", й: "i", ц: "ts", ф: "f", ж: "zh", э: "e" };

const STRONG_FLAT = STRONG.map((t) => flatten(t, true)).filter((t) => t.length >= 4);
const WHOLE_FLAT = new Set(WHOLE.map((t) => flatten(t)).filter((t) => t.length >= 2));
const RESERVED_FLAT = new Set(RESERVED.map((t) => flatten(t)));

/** Pieces of the name a person would read as words: split at . - _ and digits, and before capitals */
function pieces(raw: string): string[] {
  return raw
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[\s._\-0-9]+/)
    .map((p) => flatten(p))
    .filter(Boolean);
}

export type Blocked = "reserved" | "offensive" | null;

export function usernameBlocked(raw: string): Blocked {
  const whole = flatten(raw);
  if (!whole) return null;
  if (RESERVED_FLAT.has(whole)) return "reserved";
  // Strong words are also looked for with doubled letters squashed, so "fuuck" and "shiit" are caught
  const squashed = flatten(raw, true);
  if (STRONG_FLAT.some((t) => squashed.includes(t))) return "offensive";
  if (WHOLE_FLAT.has(whole) || pieces(raw).some((p) => WHOLE_FLAT.has(p))) return "offensive";
  return null;
}
