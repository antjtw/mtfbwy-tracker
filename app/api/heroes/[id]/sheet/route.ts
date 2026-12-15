import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { ruleConditions } from "@/lib/rules/conditions";
import { armourById } from "@/lib/hero/data/itemSource";
import { armourPatch } from "@/lib/hero/applyEquipment";
import { sanitizeConditions, sanitizeCredits, sanitizeInventory, sanitizeLoadout, sanitizeNotes } from "@/lib/hero/playData";

export const dynamic = "force-dynamic";

/** Saves what a player keeps on the sheet: { loadout?, inventory?, credits?, notes?, conditions?, armourId? }. Only the parts sent change. armourId is the armour worn ("" for none). */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const hero = await access.store.hero(id);
  if (!hero) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const play = { used: {}, ...(hero.play ?? {}) };
  let changed = false;
  if ("loadout" in body) {
    const v = sanitizeLoadout(body.loadout);
    if (!v) return NextResponse.json({ error: "invalid_loadout" }, { status: 400 });
    play.loadout = v;
    changed = true;
  }
  if ("inventory" in body) {
    const v = sanitizeInventory(body.inventory);
    if (!v) return NextResponse.json({ error: "invalid_inventory" }, { status: 400 });
    play.inventory = v;
    changed = true;
  }
  if ("credits" in body) {
    const v = sanitizeCredits(body.credits);
    if (v === null) return NextResponse.json({ error: "invalid_credits" }, { status: 400 });
    play.credits = v;
    changed = true;
  }
  if ("notes" in body) {
    const v = sanitizeNotes(body.notes);
    if (v === null) return NextResponse.json({ error: "invalid_notes" }, { status: 400 });
    play.notes = v;
    changed = true;
  }
  if ("conditions" in body) {
    const v = sanitizeConditions(body.conditions, ruleConditions().map((c) => c.id));
    if (!v) return NextResponse.json({ error: "invalid_conditions" }, { status: 400 });
    play.conditions = v;
    changed = true;
  }
  let equipment = hero.equipment;
  let characterPatch: ReturnType<typeof armourPatch>;
  if ("armourId" in body) {
    const v = body.armourId;
    if (v !== "" && !(typeof v === "string" && armourById(v))) return NextResponse.json({ error: "invalid_armour" }, { status: 400 });
    const next = { ...(hero.equipment ?? {}) };
    if (v === "") delete next.armourId;
    else next.armourId = v as string;
    characterPatch = armourPatch(hero.equipment, next);
    equipment = next;
    changed = true;
  }
  if (!changed) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    await access.store.saveHero(id, { ...hero, play, ...(equipment ? { equipment } : {}) }, characterPatch);
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
