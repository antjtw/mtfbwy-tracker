import type { SkillName, Trait } from "../types";

/** What each skill covers, in the rulebook's own words (Playing, Hero bonuses, Skill modifiers). Shown beside the option when a source asks you to choose one. */
export const SKILL_TEXT: Record<SkillName, string> = {
  "Athletics": "Climbing, jumping, swimming, and other feats of physical exertion.",
  "Astrogation": "Navigating hyperspace routes, star maps, and galactic phenomena.",
  "Animal Handling": "Calming, controlling, or interacting with beasts based on experience and understanding.",
  "Coercion": "Intimidating or threatening others to force compliance through presence or strength.",
  "Coordination": "Balance, precision, and fine motor control, including delicate or technical tasks.",
  "Deception": "Lying, misdirection, and manipulating others through falsehoods.",
  "History": "Recalling events, figures, wars, and lost civilisations.",
  "Insight": "Reading intent, spotting lies, and anticipating behaviour.",
  "Investigation": "Searching for clues and drawing conclusions from evidence.",
  "Medicine": "Stabilising injuries, diagnosing conditions, and applying treatment.",
  "Negotiation": "Bargaining, persuasion, and finding mutually beneficial outcomes.",
  "Perception": "Noticing details, detecting threats, and maintaining awareness of surroundings.",
  "Piloting": "Operating vehicles and starships, including complex manoeuvres.",
  "Religion": "Knowledge of Force traditions, beliefs, rituals, and hidden sects.",
  "Skulduggery": "Criminal techniques such as pickpocketing, lockpicking, disguise, and infiltration.",
  "Stealth": "Moving unseen, unheard, and avoiding detection.",
  "Survival": "Enduring and navigating natural environments, recognising dangers and resources.",
  "Technology": "Using, repairing, and exploiting computers, droids, and networked systems.",
};

/** What each trait covers (Playing, Hero bonuses, Trait modifiers) */
export const TRAIT_TEXT: Record<Trait, string> = {
  STR: "Physical power and raw might.",
  AGI: "Speed, reflexes, and coordination.",
  RES: "Endurance and the ability to withstand hardship.",
  FOR: "Connection to the Force. This does not inherently indicate Force sensitivity.",
  INT: "Logic, memory, and problem-solving.",
  PRE: "Personality, awareness, and social influence.",
};
