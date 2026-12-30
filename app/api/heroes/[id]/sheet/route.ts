import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { ruleConditions } from "@/lib/rules/conditions";
import { armourById } from "@/lib/hero/data/itemSource";
import { armourPatch } from "@/lib/hero/applyEquipment";
import { sanitizeWeaponLevels } from "@/lib/hero/weaponLevels";
import { sanitizeConditions, sanitizeCredits, sanitizeInventory, sanitizeLoadout, sanitizeNotes } from "@/lib/hero/playData";

import { logHeroEvent, portraitOf } from "@/lib/groups/feed";

export const dynamic = "force-dynamic";

/** Saves what a player keeps on the sheet: { loadout?, inventory?, weaponLevels?, credits?, notes?, conditions?, armourId?, shieldId? }. Only the parts sent change. armourId is the armour worn and shieldId the shield carried ("" for none). */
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
  if ("weaponLevels" in body) {
    const v = sanitizeWeaponLevels(body.weaponLevels);
    if (!v) return NextResponse.json({ error: "invalid_weapon_levels" }, { status: 400 });
    play.weaponLevels = v;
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
  if ("armourId" in body || "shieldId" in body) {
    const next = { ...(hero.equipment ?? {}) };
    // armourId takes armour only and shieldId takes shields only. An old Hero's shield saved as armour is the shield.
    if ("armourId" in body) {
      const v = body.armourId;
      if (v !== "" && !(typeof v === "string" && armourById(v) && !armourById(v)!.shield)) return NextResponse.json({ error: "invalid_armour" }, { status: 400 });
      delete next.armourId;
      if (v !== "") next.armourId = v as string;
      // A shield that was stored as armour moves to its own place so the two can be worn together
      const old = hero.equipment?.armourId ? armourById(hero.equipment.armourId) : undefined;
      if (old?.shield && !next.shieldId && !("shieldId" in body)) next.shieldId = old.id;
    }
    if ("shieldId" in body) {
      const v = body.shieldId;
      if (v !== "" && !(typeof v === "string" && armourById(v)?.shield)) return NextResponse.json({ error: "invalid_shield" }, { status: 400 });
      delete next.shieldId;
      if (v !== "") next.shieldId = v as string;
    }
    const used = Number((await access.store.character(id))?.ar_used ?? 0);
    characterPatch = armourPatch(hero.equipment, next, used);
    equipment = next;
    changed = true;
  }
  if (!changed) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    await access.store.saveHero(id, { ...hero, play, ...(equipment ? { equipment } : {}) }, characterPatch);
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  if ("conditions" in body && access.userId) {
    const ch = await access.store.character(id).catch(() => null);
    if (ch) {
      const names = new Map(ruleConditions().map((c) => [c.id, c.name]));
      const was = new Set(hero.play?.conditions ?? []);
      const now = new Set(play.conditions ?? []);
      const who = { heroId: id, owner: access.userId, name: ch.name, avatar: portraitOf(hero.identity?.portrait) };
      for (const c of now) if (!was.has(c)) await logHeroEvent(who, c === "dying" ? { kind: "dying" } : { kind: "condition_begins", condition: names.get(c) ?? c });
      for (const c of was) if (!now.has(c)) await logHeroEvent(who, c === "dying" ? { kind: "dying_ends" } : { kind: "condition_ends", condition: names.get(c) ?? c });
    }
  }
  return NextResponse.json({ ok: true });
}
