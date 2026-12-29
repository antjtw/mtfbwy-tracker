import { BOOKS } from "./species";

/**
 * The Vox Astrum: languages, tongues and means of communication (Notion, "The Vox Astrum", last edited 7 May 2026).
 * `summary` is the short line for a list; `text` is the full entry. `book` is the source book it is included in.
 */
export interface Language {
  id: string;
  name: string;
  summary: string;
  text: string;
  book: (typeof BOOKS)[number];
}

const CORE = BOOKS[0];
const ANTIQUES = BOOKS[6];
const ALLIES = BOOKS[5];
const STORMWALL = BOOKS[3];

export const LANGUAGES: readonly Language[] = [
  {
    id: "galactic-basic",
    name: "Galactic Basic",
    summary: "The most prevalent language in the galaxy, with many dialects and accents.",
    text: "Known as Standard Galactic Basic, Basic or Galactic Standard, Galactic Basic is the most prevalent language in the galaxy, represented with a number of different dialects and accents. If you speak or understand Galactic Basic, you are able to read and understand the Aurebesh, High Galactic and Outer Rim Basic scripts.",
    book: CORE,
  },
  {
    id: "low-core-basic",
    name: "Low Core Basic",
    summary: "A form of Basic with a different script, which Galactic Basic speakers cannot interpret.",
    text: "A form of basic that uses a different script entirely, and cannot be interpreted by speakers of Galactic Basic.",
    book: ANTIQUES,
  },
  {
    id: "huttese",
    name: "Huttese",
    summary: "Spoken on Hutt controlled worlds, and a widespread trade language.",
    text: "A language often spoken on Hutt controlled worlds, originating from the Hutt species. Huttese was also a widespread trade language. Huttese contained structural similarities to Aqualish and Rodian, so that a speaker may infer meaning from any of these languages.",
    book: CORE,
  },
  {
    id: "shyriiwook",
    name: "Shyriiwook",
    summary: "The language of the Wookiees: growls and howls, hard for anyone else to speak.",
    text: "Shyriiwook was a language of the Wookiees. The language consisted of growling and howls, and thus was difficult for anyone not a Wookiee to speak or learn. It had over one-hundred-and-fifty words for wood, and many words for bloodshed. Those who understand Shyriiwook may also read Wookiee Script.",
    book: CORE,
  },
  {
    id: "binary",
    name: "Binary",
    summary: "Droidspeak: beeps and whistles strung into sentences.",
    text: "Also known as droidspeak or astromech, was the language commonly spoken by droids. It consisted of a set of beeps and whistles strung together into what resembled sentences. Binary often had to be translated for organics via computer systems, however some were able to understand it.",
    book: CORE,
  },
  {
    id: "twileki",
    name: "Twi’leki",
    summary: "Also known as Ryl: spoken sounds plus a sign language using the lekku.",
    text: "Also known as Ryl, was a language spoken by Twi’leks from Ryloth. It combined verbal sounds and an elaborate sign language using the Twi’lek’s head-tails, called lekku. That sign language allowed the Twi’leks to communicate complete concepts without having to pronounce a single word. Other species without head-tails may only be able to commune in verbal Twi’leki.",
    book: CORE,
  },
  {
    id: "rodian",
    name: "Rodian",
    summary: "Also known as Rodese, spoken by Rodians.",
    text: "Also known as Rodese, was a language spoken by members of the Rodian species. Rodian contained structural similarities to Huttese and Aqualish, so that a speaker may infer meaning from any of these languages.",
    book: CORE,
  },
  {
    id: "aqualish",
    name: "Aqualish",
    summary: "A guttural language of low rolling consonants, native to the Aqualish of Ando.",
    text: "The native tongue of the Aqualish of Ando, a guttural language thick with low rolling consonants and slow, deliberate vowels. Aqualish contained structural similarities to Huttese and Rodian, so that a speaker may infer meaning from any of these languages. The three Aqualish subspecies, Aquala, Quara, and Ualaq, each carried distinct regional accents, and most Aqualish could place another’s home district within a few words.",
    book: ALLIES,
  },
  {
    id: "barabel",
    name: "Barabel",
    summary: "A hissing, clicking tongue of the saurian Barabel of Barab.",
    text: "A hissing, clicking tongue spoken by the saurian Barabel of Barab. Barabel made heavy use of low sibilants and throat rasps that most humanoid species could not reproduce without injury. Speakers tended to bare their needle-sharp teeth as a natural part of speech, which other species often misread as a threat display. Those who understood Barabel could also read the rough, glyph-based hunting marks the Barabel left on rocks and tree-trunks.",
    book: ALLIES,
  },
  {
    id: "bith",
    name: "Bith",
    summary: "A precise, layered language with endless words for sound, tone and music.",
    text: "A precise and richly layered language native to Clak’dor VII. Bith was famous for the sheer number of words it contained for sound, tone, and music. A Bith speaker could distinguish between dozens of tonal qualities that most species heard as identical. As a result, Bith was widely used in scientific and musical circles across the galaxy. Those who understand Bith could also read Bith script, an angular notation system used to record both written records and musical compositions.",
    book: CORE,
  },
  {
    id: "cerean",
    name: "Cerean",
    summary: "The slow, measured tongue of the Cereans, with long multi-clause sentences.",
    text: "The slow, measured tongue of the Cereans of Cerea. Native speakers were known for their deliberate pacing and long, multi-clause sentences, a reflection of the binary brains processing each thought along two parallel lines. Cerean was rarely heard off-world, as most Cereans who travelled the galaxy preferred to speak Galactic Basic out of courtesy. A non-Cerean speaker who attempted Cerean was often understood, but rarely without a small, polite smile.",
    book: CORE,
  },
  {
    id: "evereni",
    name: "Evereni",
    summary: "The tongue of the exiled Evereni, splintered into dozens of regional forms.",
    text: "The native tongue of the slate-grey Evereni, scattered across the galaxy after the storms that destroyed Everon five centuries ago. Evereni had no single dialect. Exile and survival had splintered the language into dozens of regional forms, each shaped by the worlds the Evereni had passed through. Two Evereni meeting for the first time would often spend their opening exchange testing one another’s accents, finding common ground before any business was done.",
    book: STORMWALL,
  },
  {
    id: "ghor",
    name: "Ghor",
    summary: "The proud, lyrical language of the Ghorman people, written in two scripts.",
    text: "The proud and lyrical language of the Ghorman people, traditionally written in two paired scripts: Ghorelle, also called High Ghor, used in formal and ceremonial writing; and Dixian, or Low Ghor, used in everyday correspondence and trade. Ghormans took great pride in the survival of their language and would often greet visitors in Ghor first, switching to Galactic Basic only once respect had been shown. Those who understand Ghor could read and write in both scripts.",
    book: CORE,
  },
  {
    id: "pheromonal-communication",
    name: "Pheromonal Communication",
    summary: "Mood, intent and warning conveyed through scent, used by Rodians.",
    text: "Used by the Rodian species alongside their spoken tongue, pheromonal communication conveyed mood, intent, and warning through scent rather than sound. A Rodian’s pheromones could carry meaning across a crowded room without a single word being spoken, though only those with the right olfactory senses, typically other Rodians, could read them clearly. Some skilled hunters and trackers across the galaxy have learned to interpret the strongest of these signals.",
    book: CORE,
  },
  {
    id: "poobian",
    name: "Poobian",
    summary: "The booming, deep-throated tongue of the Pooba of Myllnaab.",
    text: "The booming, deep-throated tongue of the Pooba of Myllnaab. Poobian made use of resonant chest tones and rumbling pitch shifts that no smaller-throated species could reproduce. Pooba could understand Galactic Basic perfectly well, but the shape of their vocal apparatus prevented them from speaking it. A Pooba abroad in the galaxy was therefore often heard speaking Poobian, while answering questions put to them in Basic.",
    book: STORMWALL,
  },
  {
    id: "tynnan",
    name: "Tynnan",
    summary: "A whistling, chittering tongue with scent and whisker modifiers.",
    text: "The whistling, chittering tongue of the Tynnan of Tynna, a freshwater world of fishing cooperatives and lottery-elected officials. Tynnan was rich in scent-based and whisker-based modifiers that subtly altered the meaning of spoken words, modifiers that other species could neither sense nor learn. Tynnans could understand Galactic Basic but could not pronounce it cleanly, and were often heard speaking their own language while listening attentively in another.",
    book: STORMWALL,
  },
  {
    id: "vintian",
    name: "Vintian",
    summary: "A slow, grinding tongue with mineral resonances no fleshy mouth can make.",
    text: "The slow, grinding tongue of the Vintians of Vint. Vintian was spoken at frequencies and with mineral resonances that no fleshy mouth could reproduce. To most species, a Vintian conversation sounded like distant rocks settling in the dark. Vintians could understand Galactic Basic but could not pronounce a word of it. Skilled translators sometimes used vibration-sensitive rigs to capture the lower registers of Vintian speech for record.",
    book: STORMWALL,
  },
  {
    id: "pkorian",
    name: "Pkorian",
    summary: "The fluid, bird-like tongue of the Pkorians, full of trills and clicks.",
    text: "The fluid, bird-like tongue of the Pkorians of Pkori, a hidden world in Wild Space. Pkorian was rich with trills, clicks, and rapid pitch shifts, a reflection of the dense forests the species had evolved within, where carrying clearly through the canopy mattered more than carrying loudly. Few off-worlders had heard Pkorian before the species began leaving home; fewer still had learned to speak it.",
    book: CORE,
  },
];

export const LANGUAGE_BY_NAME: Record<string, Language> = Object.fromEntries(LANGUAGES.map((l) => [l.name.toLowerCase(), l]));

/**
 * What a species speaks and understands from the start, where the rulebook or the Vox Astrum says so.
 * Keyed by species name. A species not listed here shows no starting languages rather than a guess.
 */
export const SPECIES_LANGUAGES: Record<string, { speaks: string[]; understands?: string[] }> = {
  Bith: { speaks: ["Galactic Basic", "Bith"] },
  Cerean: { speaks: ["Galactic Basic", "Cerean"] },
  Human: { speaks: ["Galactic Basic"] },
  Rodian: { speaks: ["Galactic Basic", "Rodian", "Pheromonal Communication"] },
  "Twi’lek": { speaks: ["Galactic Basic", "Twi’leki"] },
  Wookiee: { speaks: ["Shyriiwook"], understands: ["Galactic Basic"] },
  Pooba: { speaks: ["Poobian"], understands: ["Galactic Basic"] },
  Tynnan: { speaks: ["Tynnan"], understands: ["Galactic Basic"] },
  Vintian: { speaks: ["Vintian"], understands: ["Galactic Basic"] },
  Pantoran: { speaks: ["Galactic Basic"] },
  Pkorian: { speaks: ["Galactic Basic", "Pkorian"] },
  Besalisk: { speaks: ["Galactic Basic", "Besalisk"] },
  Anzellan: { speaks: ["Galactic Basic", "Anzellan", "Binary"] },
  Aqualish: { speaks: ["Galactic Basic", "Aqualish"] },
  Barabel: { speaks: ["Galactic Basic", "Barabel"] },
  Gand: { speaks: ["Galactic Basic", "Gand"] },
  Togorian: { speaks: ["Galactic Basic", "Togorian"] },
  Tusken: { speaks: ["Tusken", "Tusken sign language"], understands: ["Galactic Basic"] },
  Evereni: { speaks: ["Galactic Basic", "Evereni"] },
  Kage: { speaks: ["Galactic Basic", "Kage"] },
  Iktotchi: { speaks: ["Galactic Basic", "Iktotchese"] },
  Kiffar: { speaks: ["Galactic Basic"] },
  Ikkrukkian: { speaks: ["Galactic Basic"] },
  Chironian: { speaks: ["Galactic Basic", "Chironian"] },
  Anomid: { speaks: ["Anomid sign language"], understands: ["Galactic Basic"] },
  Mustafarian: { speaks: ["Galactic Basic", "Mustafarian"] },
  Dashade: { speaks: ["Galactic Basic", "Dashadi"] },
  Nautolan: { speaks: ["Galactic Basic", "Nautila"] },
  Lasat: { speaks: ["Galactic Basic", "Lasat"] },
  Trandoshan: { speaks: ["Dosh", "Galactic Basic"] },
  Umbaran: { speaks: ["Galactic Basic", "Umbaran"] },
  Zabrak: { speaks: ["Galactic Basic", "Zabraki"] },
  Kalleran: { speaks: ["Galactic Basic", "Kall"] },
  Nikto: { speaks: ["Galactic Basic", "Nikto"] },
  "Mon Calamari": { speaks: ["Galactic Basic", "Mon Calamarian"] },
  "Tiss’shar": { speaks: ["Galactic Basic", "Tiss’shar"] },
  Clawdite: { speaks: ["Galactic Basic", "Zolanese"] },
  "Droid, second class": { speaks: ["Binary"], understands: ["Galactic Basic"] },
  "Droid, third class": { speaks: ["Galactic Basic", "Binary"] },
  "Droid, fourth class": { speaks: ["Binary"], understands: ["Galactic Basic"] },
};

/** A text choice that is a single language (a "languages" choice, such as a droid's five, is still free text) */
export const isLanguageChoice = (id: string) => /^language(-\d+)?$/.test(id);

export const norm = (s: string) => s.trim().toLowerCase().replace(/’/g, "'");
