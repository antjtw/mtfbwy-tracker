import { emptyHero, MAX_LEVEL } from "./engine";
import { sanitizeEntry } from "./levelup";
import { equipmentProblem, sanitizeEquipment, startingTier } from "./equipment";
import { type Hero, RULES_VERSION, TRAITS } from "./types";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/**
 * Rebuilds a Hero from untrusted JSON, keeping only the fields the builder sets and trimming lengths.
 * The engine then judges whether the decisions are valid.
 */
export function sanitizeHero(raw: unknown): Hero | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, any>;
  const h = emptyHero();
  h.rulesVersion = RULES_VERSION;
  h.species = { id: str(r.species?.id, 60), subspeciesId: r.species?.subspeciesId ? str(r.species.subspeciesId, 60) : undefined, ...(r.species?.mixedWithId ? { mixedWithId: str(r.species.mixedWithId, 60) } : {}),
    ...(r.species?.otherHalfId ? { otherHalfId: str(r.species.otherHalfId, 60) } : {}),
    ...(r.species?.redirect && TRAITS.includes(r.species.redirect.from) && TRAITS.includes(r.species.redirect.to) ? { redirect: { from: r.species.redirect.from, to: r.species.redirect.to } } : {}),
    ...(r.species?.removedFeature ? { removedFeature: str(r.species.removedFeature, 80) } : {}),
    ...(r.species?.removedNote ? { removedNote: str(r.species.removedNote, 300) } : {}),
  };
  h.origin = { id: str(r.origin?.id, 60) };
  h.path = { id: str(r.path?.id, 60), archetypeId: str(r.path?.archetypeId, 60) };
  h.career = { id: str(r.career?.id, 60) };
  for (const t of TRAITS) {
    const v = r.traitArray?.[t];
    h.traitArray[t] = Number.isInteger(v) ? v : null;
  }
  const choices: Hero["choices"] = {};
  if (r.choices && typeof r.choices === "object") {
    for (const [k, v] of Object.entries(r.choices as Record<string, unknown>).slice(0, 60)) {
      if (typeof v === "string") choices[str(k, 120)] = v.slice(0, 200);
      else if (Array.isArray(v)) choices[str(k, 120)] = v.filter((x): x is string => typeof x === "string").slice(0, 6).map((x) => x.slice(0, 60));
    }
  }
  h.choices = choices;
  // Levels taken while building are the Hero's starting levels; the engine judges whether they are legal
  h.levelLog = (Array.isArray(r.levelLog) ? r.levelLog : []).filter((e: any) => e && typeof e === "object" && Array.isArray(e.picks)).slice(0, MAX_LEVEL - 1).map((e: unknown, i: number) => sanitizeEntry(e, i + 2)).filter((e: unknown): e is NonNullable<ReturnType<typeof sanitizeEntry>> => !!e);
  h.startingLevel = 1 + h.levelLog.length;
  h.identity = {
    name: str(r.identity?.name, 80).trim(),
    backstory: str(r.identity?.backstory, 5000),
    languages: str(r.identity?.languages, 300),
    notes: str(r.identity?.notes, 2000),
  };
  if (r.equipment !== undefined) {
    // Keep only the picks this career and tier allow; the builder drops the rest when the career changes
    const eq = sanitizeEquipment(r.equipment) ?? {};
    const tier = startingTier(h);
    const kept: NonNullable<Hero["equipment"]> = {};
    if (eq.weaponId && !equipmentProblem(h.career.id, tier, { weaponId: eq.weaponId })) kept.weaponId = eq.weaponId;
    if (eq.armourId && !equipmentProblem(h.career.id, tier, { armourId: eq.armourId })) kept.armourId = eq.armourId;
    if (eq.shieldId && !equipmentProblem(h.career.id, tier, { shieldId: eq.shieldId })) kept.shieldId = eq.shieldId;
    h.equipment = kept;
  }
  return h;
}

/** An edit keeps what the builder doesn't touch (level, level-up log, imported flag) from the stored Hero */
export function sanitizeHeroEdit(raw: unknown, stored: Hero): Hero | null {
  const h = sanitizeHero(raw);
  if (!h) return null;
  h.startingLevel = stored.startingLevel;
  h.levelLog = stored.levelLog;
  if (stored.imported) h.imported = true;
  if (stored.play) h.play = stored.play;
  if (stored.identity?.portrait) h.identity.portrait = stored.identity.portrait;
  if (!h.equipment && stored.equipment) h.equipment = stored.equipment;
  return h;
}
