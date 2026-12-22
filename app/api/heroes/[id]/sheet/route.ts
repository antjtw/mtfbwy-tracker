import { NextResponse } from "next/server";
import { accessFor, changeHero } from "@/lib/accounts/heroAccess";
import { ruleConditions } from "@/lib/rules/conditions";
import { armourById } from "@/lib/hero/data/itemSource";
import { armourPatch } from "@/lib/hero/applyEquipment";
import type { Hero } from "@/lib/hero/types";
import { sanitizeConditions, sanitizeCredits, sanitizeInventory, sanitizeLoadout, sanitizeNotes } from "@/lib/hero/playData";

export const dynamic = "force-dynamic";

/** Saves what a player keeps on the sheet: { loadout?, inventory?, credits?, notes?, conditions?, armourId? }. Only the parts sent change. armourId is the armour worn ("" for none). */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const change = (hero: Hero) => {
  const play = { used: {}, ...(hero.play ?? {}) };
  let changed = false;
  if ("loadout" in body) {
    const v = sanitizeLoadout(body.loadout);
    if (!v) return { error: "invalid_loadout" };
    play.loadout = v;
    changed = true;
  }
  if ("inventory" in body) {
    const v = sanitizeInventory(body.inventory);
    if (!v) return { error: "invalid_inventory" };
    play.inventory = v;
    changed = true;
  }
  if ("credits" in body) {
    const v = sanitizeCredits(body.credits);
    if (v === null) return { error: "invalid_credits" };
    play.credits = v;
    changed = true;
  }
  if ("notes" in body) {
    const v = sanitizeNotes(body.notes);
    if (v === null) return { error: "invalid_notes" };
    play.notes = v;
    changed = true;
  }
  if ("conditions" in body) {
    const v = sanitizeConditions(body.conditions, ruleConditions().map((c) => c.id));
    if (!v) return { error: "invalid_conditions" };
    play.conditions = v;
    changed = true;
  }
  let equipment = hero.equipment;
  let characterPatch: ReturnType<typeof armourPatch>;
  if ("armourId" in body) {
    const v = body.armourId;
    if (v !== "" && !(typeof v === "string" && armourById(v))) return { error: "invalid_armour" };
    const next = { ...(hero.equipment ?? {}) };
    if (v === "") delete next.armourId;
    else next.armourId = v as string;
    characterPatch = armourPatch(hero.equipment, next);
    equipment = next;
    changed = true;
  }
  if (!changed) return { error: "invalid" };
    return { hero: { ...hero, play, ...(equipment ? { equipment } : {}) }, characterPatch };
  };

  try {
    const done = await changeHero(access, id, change);
    if (!done) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if ("error" in done) return NextResponse.json({ error: done.error }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
