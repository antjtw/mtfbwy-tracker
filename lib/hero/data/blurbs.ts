import { careerSource, house, originSource } from "./entrySource";
import { SOURCE_SPECIES, sourceFor } from "./speciesSource";

/*
 * The short flavour line shown on each choice in the builder, from the rules entries (Luminous Beings Collection,
 * Your First Steps Into A Larger World, Galactic Occupations). Not every option has one yet; the card falls back to what it gives.
 */
const HAND_SPECIES_BLURBS: Record<string, string> = {
  "aqualish": "Aqualish are sentient humanoids, recognisable by their dense fur, powerful builds, and distinctive black eyes. Cultural and biological divergence has produced several subspecies, each adapted to different environments and ways of life.",
  "barabel": "Imposing saurians that imposed prodigious physical strength, a mouth brimmed with needle-sharp teeth and thick, armoured scales.",
  "bith": "Large headed aliens with a knack for science and music, the Bith were a peaceful, intelligent race.",
  "cerean": "Mammalian humanoids with massive coned craniums that contained complex binary brains.",
  "gand": "Insectoid findsmen from a mist-shrouded world, armoured in chitin and famously hard to surprise. Some Gand breathe ammonia and wear respirators off-world; others have no lungs at all.",
  "human": "Bipedal, intelligent mammalians that are commonly encountered throughout the galaxy with a diverse set of skills and abilities.",
  "dashade": "Hulking reptilians with smooth dark skin, lamprey-like mouths and heavy claws. Few in number and rarely seen, Dashades turn up as pirates, enforcers and hired killers, and more than one Force user has learned the hard way that the Force slides off them.",
  "nautolan": "Amphibious humanoids from Glee Anselm, crowned with long head-tails that taste the moods of everyone nearby. Nautolans are often the happiest beings in a room, even when that room is on fire.",
  "pantoran": "Blue-skinned near-humans native to the icy moon of Pantora, recognisable by their golden facial markings and yellow eyes. Pantoran society treats politics as an art form — most Pantorans grow up debating, negotiating, and tracing family lineages with a passion that borders on sport.",
  "pkorian": "Tall, slender humanoids with deep-red skin and long fingers, hailing from a hidden world in Wild Space. Most Pkorians have never seen a starship before leaving home. Within them beat two hearts.",
  "rodian": "A reptilian species with antennae, green, blue, red or yellow with scaled skin, large round pupil-less eyes, and snouts.",
  "togorian": "Tall, proud felines with retractable claws, digitigrade feet and a sibilant voice. Their short, thick fur ranges from white to orange and red, often striped or spotted.",
  "tusken": "Nomadic people of Tatooine's Dune Sea, wrapped head to toe in cloth and tradition. Tuskens never unmask before others, and few outsiders have ever seen the face beneath the wrappings.",
  "twilek": "Tall, thin humanoids with skin pigment that spans a wide variety of colours. Their most distinctive feature is a pair of shapely prehensile head-tails known as lekku.",
  "wookiee": "Shaggy giants from an arboreal world, the tall and commanding Wookiee species is an impressive sight to even the most jaded spacer. Despite their fearsome and savage countenance, Wookiees are intelligent, sophisticated, loyal and trusting.",
  "evereni": "A nomadic species of slate-grey humanoids with pitch-black eyes, scattered across the galaxy after the storms that destroyed their homeworld. Centuries of survival have honed them into masters of deception, but a quiet few still hold to the old name Evereni — caretakers.",
  "kage": "Pale, striking near-humans from the subterranean cities of Quarzite, raised on a warrior culture forged in endless war with the Belugans above. Kage are quick, athletic and remember almost everything, from very nearly the day they were born.",
  "ikkrukkian": "Ikkrukkians, also known as Ikkrukki, were a sentient species native to the Mid Rim planet Ikkrukk.",
  "pooba": "Towering, blue-furred sentients with snarling speech and oversized ears. A Pooba youngling stands barely knee-high, but a fully-grown adult can rise above three metres — gentle of heart, fearsome of voice.",
  "tynnan": "Furred, bucktoothed semi-aquatic mammalians with sleek pelts and broad snouts. Tynnans are jovial, curious, and deceptively shrewd. Their poor eyesight is more than made up for by an extraordinary sense of smell — Tynnan trackers are quietly prized across the galaxy.",
  "vintian": "To most species, a Vintian looks like a tall, dark, flinty boulder. To a Vintian, every other species looks alarmingly soft. They speak slowly, in a tongue that cannot be pronounced by anything with a mouth, and they make extraordinary navigators.",
  "droid-2": "The engineering specialists of the galaxy — short, sturdy droids built to keep starships flying and complex systems running. Their domes spin, their voices chirp in Binary, and they are quietly indispensable to any crew. Astromechs are second class droids.",
  "droid-3": "The linguists, diplomats, and stewards of the galaxy — designed for social grace and service rather than combat. Most speak fluently across a dozen languages and read every cultural cue, though their stiff gait and nervous demeanour have made them the butt of more than one cantina joke. Protocol droids are third class droids.",
  "droid-4": "Security droids stand where their owners would rather not — at the door of a sealed vault, on the deck of a contested freighter, in the line of fire. Built for combat and coercion, they wear factory-fitted plating across their chassis and carry a temperament shaped by their orders. Fourth class droids include enforcers, war droids, and the heavier variants used by Hutt cartels and Imperial garrisons.",
  "besalisk": "Broad, four-armed giants with a bony three-pronged crest and an inflatable wattle at the throat. Besalisks live for centuries, and a Besalisk who runs a diner on Coruscant may well have been doing something else entirely four hundred years earlier.",
  "lasat": "Tall, broad-shouldered and covered in short striped fur, with wide eyes, long ears and longer legs. Lasats are big enough to end most arguments by standing up, and most of them would rather laugh, grumble or wander off than make you. Their spiritual leaders speak of the Ashla, the guiding spirit that once promised to lead them home.",
  "trandoshan": "Heavy-set reptilian hunters with scaled hides and infrared eyes, who worship the Scorekeeper and count their worth in the prey they bring down. A Trandoshan who loses an arm grows another, which does little to discourage them.",
  "kiffar": "Near-humans from Kiffu and Kiffex, marked by clan tattoos across the face and blood a deeper red than most. The Force tends to slide off a Kiffar, and a rare few can read the memories left in objects with a single touch.",
  "chironian": "Centaur-like beings with a humanoid torso set on a four-legged equine body, and a pair of clear horns that grow from the forehead each year. Chironians keep to themselves on a scarred world of the Ash Worlds, and the few who travel are hard to forget, and harder to outrun.",
  "clawdite": "Coarse-skinned reptilians, yellow to deep green, with slitted eyes and the knack of wearing almost any humanoid face. Zolan's scorched climate gave them the trick, and a long habit of trusting nobody gave them the rest: a Clawdite checks who you are by how you talk, never by how you look.",
  "anzellan": "Tiny tinkerers no bigger than a newborn of most species, with floating micro-lenses in their eyes that pick out details nobody else can see. Anzellans end up in droid shops, slicing dens and starship guts, usually elbow-deep in something and talking the whole time.",
  "zabrak": "Horned near-humans with two hearts and a reputation for pride that most of them have earned. Zabraks come from hard worlds, and they tend to treat everywhere else as a little soft by comparison.",
  "kalleran": "Tall, green-striped and barefoot, with three-fingered hands, three-toed feet and fin-like antennae where most species keep a nose and ears. Kallerans breathe through their skin, drink more than most, and trust themselves well before they trust anyone else.",
  "nikto": "Leathery, horned humanoids from Kintan, best known across the galaxy as the muscle behind the Hutts. Kintan bred several distinct Nikto, each shaped by a different corner of a hard world.",
  "anomid": "Slight, quiet humanoids from Yablari who have no voices of their own. Anomids sign among themselves and wear vocoder masks to speak with everyone else, which made them a favourite target for Imperial checkpoints convinced the mask was hiding someone.",
  "mon-calamari": "Amphibious humanoids from the ocean world of Mon Cala, with high domed heads and large round eyes set wide apart. Peaceful by nature and stubborn when pushed, they build some of the finest starships in the galaxy and, when they have to, command them.",
  "mustafarian": "Insectoid miners from the caves beneath Mustafar's lava fields, armoured in the cast-off shells of lava fleas. Two subspecies share the work: tall Northerners who guard and ride, and squat Southerners who haul and scoop where the heat is worst.",
  "tissshar": "Lean, predatory reptiles who walk on two legs and close deals the way their ancestors closed on prey. Tiss'shar merchants work every major hyperlane, and the ones who tire of trade make patient, unhurried assassins.",
};

/** The rulebook's own line wins; the hand-copied one stays for species the source books don't cover yet */
export const SPECIES_BLURBS: Record<string, string> = Object.fromEntries(
  [...new Set([...Object.keys(HAND_SPECIES_BLURBS), ...SOURCE_SPECIES.map((s) => s.id)])].flatMap((id) => {
    const text = sourceFor(id)?.blurb || HAND_SPECIES_BLURBS[id];
    return text ? [[id, text]] : [];
  }),
);

const HAND_ORIGIN_BLURBS: Record<string, string> = {
  "jedi-initiate": "Raised within the Jedi Temple, you know little life beyond its walls.",
  "force-sensitive": "The Force hums faintly within you, untaught but undeniable.",
  "abandoned": "Left behind to fend for yourself, you learned to survive where others failed.",
  "hardened": "Life’s cruelties taught you strength, cunning, and unbreakable will.",
  "optimist": "Sheltered beginnings left you hopeful, trusting, and perhaps naïve.",
  "prospect": "Once a candidate or hopeful recruit, mercenary, cultist, guild member, you’ve trained but never fully proven yourself.",
  "tribal": "Born into ancient customs, you thrive through community and tradition.",
  "witchborn": "Magick touched your birth, raised in cults or shaped by ichor.",
  "survivor": "Tragedy or disaster took everything, but not your will to live.",
  "addict": "You wrestled with spice, drink or worse, and lived through its grip.",
  "everyman": "No legacy, no destiny. Just grit, luck and common sense.",
  "exile": "Cast out by your people, you forged survival from isolation.",
  "privileged": "Raised among wealth, title or influence, you have rarely wanted for anything, though you may now be reckoning with what it cost others.",
};

const HAND_CAREER_BLURBS: Record<string, string> = {
  "bounty-hunter": "Feared across the galaxy, you are a predator of sentients, capturing, hunting, or eliminating for credits.",
  "droidsmith": "Specialist in creation, repair, and modification. You know droids inside and out. To you, machines are companions, puzzles, and weapons alike.",
  "force-scholar": "You live for the mysteries of the Force, studying its past, preserving its secrets, and unearthing ancient truths.",
  "freedom-fighter": "You’ve fought against oppression, tyranny, and corruption, whether for your own people or for the galaxy itself.",
  "jedi-knight": "A servant of the Order, trained in the ancient ways of the Jedi. Depending on your level, you may also be a Padawan or Master.",
  "scholar": "Knowledge is your weapon. From academia to fieldwork, you’ve spent your life in pursuit of understanding.",
  "smuggler": "You thrive in the shadows of law and empire, dealing in secrets, contraband, and quick escapes.",
  "pilot": "From small freighters to starfighters, you know how to fly, and how to survive long enough to fly again.",
  "dj": "Not all heroes carry a blaster. Some carry a beat. A DJ controls the mood, the rhythm, and the energy of a crowd.",
  "jedi-wayseeker": "Unlike other Jedi, you follow no council, only the Force itself. You travel freely, guided by instinct and purpose.",
  "nihil-cloud": "You kept the Strikes in line and the storm moving, and nobody rode with the Nihil without learning your name.",
  "gladiator": "Raised in the pits, gladiators are brutal fighters who turn combat into spectacle.",
  "labourer": "Your strength and endurance were forged through toil in fields, factories, or mines.",
  "meknek": "Hull-crawlers and vacuum-walkers, mekneks are mechanics who risk their lives repairing ships mid-flight or in deep space.",
  "outlaw": "You’re wanted across systems, for rebellion, for refusal, for crimes the powerful would rather forget. You ride alone or with the few who’d never sell you out.",
  "criminal": "You came up inside the system, the other system. Gangs, syndicates, smuggling rings, the underworld networks that move credits and contraband through every starport and slum.",
  "treasure-hunter": "Explorer of ruins, raider of tombs, finder of lost riches. Fortune and glory are your goals.",
  "ambassador": "You speak for a world, a system or a faction, and you know how to find common ground, or how to exploit it.",
  "assassin": "A silent killer, skilled in stealth, deception and precise strikes, working for syndicates, cults or your own vendettas.",
  "crime-lord": "You rose from thug to kingpin, feared and respected, pulling strings across the underworld.",
  "engineer": "Starships, generators, fortifications: if it’s big and broken, you keep it alive.",
  "jedi-outcast": "Once of the Order, you now walk another path: exile, survivor or traitor.",
  "pathfinder": "You served on a Pathfinder team, going ahead of everyone else to reach frontier worlds and bring them into the fold.",
  "slicer": "The galaxy’s networks are your playground. Firewalls and security grids are just puzzles waiting to be broken.",
  "pod-racer": "You’ve threaded canyons at nine hundred kilometres an hour with two engines, a cockpit and a prayer. Pod racers live for speed, and most of them have the scars, and the debts, to prove it.",
};

const fromRulebook = (hand: Record<string, string>, find: (id: string) => { blurb: string } | undefined) =>
  Object.fromEntries(Object.keys(hand).map((id) => [id, house(find(id)?.blurb || hand[id])]));
export const ORIGIN_BLURBS: Record<string, string> = fromRulebook(HAND_ORIGIN_BLURBS, originSource);
export const CAREER_BLURBS: Record<string, string> = fromRulebook(HAND_CAREER_BLURBS, careerSource);
