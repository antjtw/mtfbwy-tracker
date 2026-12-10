import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { armourById, weaponById } from "@/lib/hero/data/itemSource";
import { computeHero } from "@/lib/hero/engine";
import { equipmentProblem, sanitizeEquipment, weaponToLoadout } from "@/lib/hero/equipment";
import { buildSheet } from "@/lib/hero/sheet";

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
  const problem = equipmentProblem(hero.career.id, computeHero(hero).tier, equipment);
  if (problem) return NextResponse.json({ error: "not_allowed", message: problem }, { status: 400 });

  const next = { ...hero, equipment };
  const weapon = equipment.weaponId ? weaponById(equipment.weaponId) : undefined;
  if (weapon) {
    const loadout = buildSheet(hero).loadout.map((w) => ({ ...w }));
    loadout[1] = weaponToLoadout(weapon);
    next.play = { used: {}, ...(hero.play ?? {}), loadout };
  }
  const armour = equipment.armourId ? armourById(equipment.armourId) : undefined;
  const patch = hero.equipment?.armourId !== equipment.armourId && (armour || hero.equipment?.armourId)
    ? { ar_max: armour?.protection ?? 0, ar_used: 0 }
    : undefined;
  try {
    await access.store.saveHero(id, next, patch);
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
