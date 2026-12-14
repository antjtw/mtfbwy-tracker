import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { packsFor } from "@/lib/accounts/packsFor";
import { packProblems, speciesAllowed } from "@/lib/hero/packs";
import { computeHero } from "@/lib/hero/engine";
import { applyEquipment, armourPatch } from "@/lib/hero/applyEquipment";
import { sanitizeTier0 } from "@/lib/hero/powers";
import { sanitizeHeroEdit } from "@/lib/hero/sanitize";
import { trackerPatch } from "@/lib/hero/toCharacter";

export const dynamic = "force-dynamic";

/**
 * Saves an edited Hero: { hero }. Half-built Heroes can be saved as they are, so progress isn't lost;
 * the tracker's slots and build line only follow the Hero once it has nothing left to sort.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const store = access.store;
  const [character, stored] = await Promise.all([store.character(id), store.hero(id)]);
  if (!character || !stored) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as { hero?: unknown };
  const edited = sanitizeHeroEdit(body.hero, stored);
  const tiered = edited && sanitizeTier0(edited, await store.cards());
  const equipmentChanged = !!tiered && JSON.stringify(tiered.equipment ?? {}) !== JSON.stringify(stored.equipment ?? {});
  const hero = tiered && (equipmentChanged ? applyEquipment(tiered) : tiered);
  if (!hero) return NextResponse.json({ error: "invalid_hero" }, { status: 400 });
  // Once a Hero has taken a level, who they are is settled: species, origin, career and path stay as they were (a Hero brought in from the old tracker and not yet complete is still open)
  if (stored.levelLog.length > 0 && !stored.imported && (hero.species.id !== stored.species.id || hero.origin.id !== stored.origin.id || hero.career.id !== stored.career.id || hero.path.id !== stored.path.id || hero.path.archetypeId !== stored.path.archetypeId)) {
    return NextResponse.json({ error: "locked", issues: [{ message: "Species, origin, career and path are locked once a Hero has taken a level" }] }, { status: 400 });
  }
  // An account's Hero can keep a species whose pack was later switched off, but can't switch to one it doesn't have
  if (access.userId && hero.species.id !== stored.species.id && !speciesAllowed(hero.species.id, await packsFor(access.userId))) {
    return NextResponse.json({ error: "pack_not_enabled", issues: [{ message: "That species comes from a content pack your account doesn’t have yet" }] }, { status: 400 });
  }
  if (access.userId) {
    const packIssues = packProblems(hero, await packsFor(access.userId), stored);
    if (packIssues.length) return NextResponse.json({ error: "pack_not_enabled", issues: packIssues.map((message) => ({ message })) }, { status: 400 });
  }
  if (!hero.identity.name) return NextResponse.json({ error: "incomplete", issues: [{ code: "missing", message: "Give your Hero a name" }] }, { status: 400 });

  const issues = computeHero(hero).issues;
  const complete = issues.length === 0;
  if (complete) hero.imported = undefined;
  try {
    const armour = equipmentChanged ? armourPatch(stored.equipment, hero.equipment) : undefined;
    await store.saveHero(id, hero, { ...(complete ? trackerPatch(hero, character) : { name: hero.identity.name }), ...(armour ?? {}) });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ complete, issues });
}
