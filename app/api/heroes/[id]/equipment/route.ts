import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { applyEquipment, armourPatch } from "@/lib/hero/applyEquipment";
import { equipmentProblem, sanitizeEquipment, startingTier } from "@/lib/hero/equipment";

export const dynamic = "force-dynamic";

/**
 * Saves the weapon and armour a Hero picks from the item list: { equipment: { weaponId?, armourId? } }.
 * The pick is checked against the career's list and the Hero's tier. A weapon goes into the primary slot of the loadout;
 * armour sets the armour slots on the tracker, and its Evasion change is worked out by the engine.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const [character, hero] = await Promise.all([access.store.character(id), access.store.hero(id)]);
  if (!character || !hero) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as { equipment?: unknown };
  const equipment = sanitizeEquipment(body.equipment);
  if (!equipment) return NextResponse.json({ error: "invalid_equipment" }, { status: 400 });
  const problem = equipmentProblem(hero.career.id, startingTier(hero), equipment);
  if (problem) return NextResponse.json({ error: "not_allowed", message: problem }, { status: 400 });

  const next = applyEquipment({ ...hero, equipment });
  const patch = armourPatch(hero.equipment, equipment);
  try {
    await access.store.saveHero(id, next, patch);
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
