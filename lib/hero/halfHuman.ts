import { SPECIES_BY_ID } from "./data/species";
import { featureSlug, featureTag, SPECIES_FEATURES, type FeatureText } from "./data/features";
import { SPECIES_LANGUAGES } from "./data/languages";
import type { Grant, Hero, Species } from "./types";

/*
 * Half-human (Luminous Beings Collection): a Human parent and a parent of another playable species, the "other half".
 * The Hero takes the other half's trait increases (one may move to any trait, never both onto the same one), a Species Damage
 * Threshold of 3 or the other half's if lower, Defiant, and every feature of the other half except vision types and anything
 * from the shape of the body (tagged in data/features.ts). The GM may remove one further feature. Size, movement and the like,
 * and languages, come from the other half; the Hero also speaks Galactic Basic.
 */
export const HALF_HUMAN_ID = "half-human";
type Ref = Hero["species"];

/** Species that can be the other half: any playable species except Human, droids and Half-human itself */
export const otherHalves = (): Species[] => Object.values(SPECIES_BY_ID).filter((s) => s.id !== "human" && s.id !== HALF_HUMAN_ID && !s.id.startsWith("droid-"));

export const isHalfHuman = (ref: Pick<Ref, "id">) => ref.id === HALF_HUMAN_ID;
export const otherHalfOf = (ref: Ref): Species | undefined => (isHalfHuman(ref) && ref.otherHalfId ? otherHalves().find((s) => s.id === ref.otherHalfId) : undefined);

/** The increases of the other half after the Hero has moved one, so the engine can add them like any species grant */
function movedGrants(other: Species, redirect: Ref["redirect"]): Grant[] {
  return other.grants.map((g) => (g.type === "trait_increase" && redirect && g.trait === redirect.from ? { ...g, trait: redirect.to } : g));
}

/** What is wrong with a Half-human's choices, in the words the builder shows */
export function halfHumanProblems(ref: Ref): string[] {
  if (!isHalfHuman(ref)) return [];
  const other = otherHalfOf(ref);
  if (!other) return [ref.otherHalfId ? "That species can’t be the other half of a Half-human" : "Choose the other half"];
  const out: string[] = [];
  const increases = other.grants.filter((g) => g.type === "trait_increase");
  if (ref.redirect) {
    if (!increases.some((g) => g.type === "trait_increase" && g.trait === ref.redirect!.from)) out.push("Choose one of the other half’s trait increases to move");
    else {
      const after = movedGrants(other, ref.redirect).flatMap((g) => (g.type === "trait_increase" ? [g.trait] : []));
      if (new Set(after).size !== after.length) out.push("Both increases can’t land on the same trait");
    }
  }
  if (ref.removedFeature && !(SPECIES_FEATURES[other.id] ?? []).some((f) => featureSlug(f.name) === ref.removedFeature)) out.push("The feature the GM removed isn’t one of the other half’s");
  return out;
}

/**
 * The species the engine works with. Every species but Half-human is the entry itself; a Half-human is built from the other half:
 * its increases (with any move), its skill and slot grants and choices, its kinds, and the lower threshold.
 */
export function speciesOf(ref: Ref): Species | undefined {
  const base = SPECIES_BY_ID[ref.id];
  if (!base || !isHalfHuman(ref)) return base;
  const other = otherHalfOf(ref);
  if (!other) return base;
  return {
    ...base,
    name: `Half-human (${other.name})`,
    threshold: Math.min(3, other.threshold),
    grants: movedGrants(other, ref.redirect),
    choices: other.choices,
    subspeciesLabel: other.subspeciesLabel,
    subspecies: other.subspecies,
    notes: undefined,
  };
}

/** Features of the other half the Half-human keeps, and those left out with the reason, for the builder and the sheet */
export function halfFeatures(ref: Ref): { kept: FeatureText[]; left: { name: string; why: "vision" | "body" | "GM" }[] } {
  const other = otherHalfOf(ref);
  if (!other) return { kept: [], left: [] };
  const kept: FeatureText[] = [];
  const left: { name: string; why: "vision" | "body" | "GM" }[] = [];
  for (const f of SPECIES_FEATURES[other.id] ?? []) {
    const tag = featureTag(other.id, f.name);
    if (tag) left.push({ name: f.name.trim(), why: tag });
    else if (ref.removedFeature && featureSlug(f.name) === ref.removedFeature) left.push({ name: f.name.trim(), why: "GM" });
    else kept.push(f);
  }
  return { kept, left };
}

/** The named features a species shows: for a Half-human, Defiant then what is kept of the other half's */
export function speciesFeaturesOf(ref: Ref): FeatureText[] {
  if (!isHalfHuman(ref)) return SPECIES_FEATURES[ref.id] ?? [];
  const defiant = (SPECIES_FEATURES.human ?? []).filter((f) => f.name.trim().toLowerCase() === "defiant");
  return [...defiant, ...halfFeatures(ref).kept];
}

/** Starting languages: Galactic Basic and the other half's */
export function halfLanguages(ref: Ref): { speaks: string[]; understands: string[] } {
  const other = otherHalfOf(ref);
  const theirs = (other && SPECIES_LANGUAGES[other.name]) || { speaks: [], understands: [] as string[] };
  return { speaks: ["Galactic Basic", ...theirs.speaks.filter((l) => l !== "Galactic Basic")], understands: (theirs.understands ?? []).filter((l) => l !== "Galactic Basic") };
}

