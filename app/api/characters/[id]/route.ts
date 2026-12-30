import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { MAX_SLOTS, type CharacterPatch } from "@/lib/types";
import { logVitals, portraitOf } from "@/lib/groups/feed";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const USED = ["hp_used", "wp_used", "ar_used"] as const;
const MAX = ["hp_max", "wp_max", "ar_max"] as const;

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const ch = await access.store.character(id);
  return ch ? NextResponse.json(ch) : NextResponse.json({ error: "not_found" }, { status: 404 });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const { role, store } = access;
  const current = await store.character(id);
  if (!current) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const patch: CharacterPatch = {};

  for (const key of [...USED, ...MAX]) {
    if (!(key in body)) continue;
    if ((MAX as readonly string[]).includes(key) && role !== "gm") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    const v = body[key];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > MAX_SLOTS) {
      return NextResponse.json({ error: "invalid_value", field: key }, { status: 400 });
    }
    patch[key] = v;
  }

  // Keep used <= max, clamping used down when a max is lowered
  for (const t of ["hp", "wp", "ar"] as const) {
    const max = patch[`${t}_max`] ?? current[`${t}_max`];
    const used = patch[`${t}_used`] ?? current[`${t}_used`];
    if (used > max) {
      if (`${t}_used` in patch && !(`${t}_max` in patch)) {
        return NextResponse.json({ error: "exceeds_max", field: `${t}_used` }, { status: 400 });
      }
      patch[`${t}_used`] = max;
    }
  }

  const updated = await store.update(current.id, patch);
  // Hit Points and Willpower ticked on the sheet go to the adventure's feed (Armour never does). Willpower a roll changes is part of the roll, so
  // the roller sends it quiet. A damage level pressed on the sheet comes with its name.
  const field = patch.hp_used !== undefined && patch.hp_used !== current.hp_used ? "hp_used" : patch.wp_used !== undefined && patch.wp_used !== current.wp_used && body.quiet !== true ? "wp_used" : null;
  if (access.userId && field) {
    const hero = await store.hero(id).catch(() => null);
    const t = field === "hp_used" ? "hp" : "wp";
    await logVitals({ heroId: id, owner: access.userId, name: current.name, avatar: portraitOf(hero?.identity?.portrait) }, current[field], patch[field] as number, patch[`${t}_max`] ?? current[`${t}_max`], field, typeof body.level === "string" ? body.level : undefined);
  }
  return NextResponse.json(updated);
}
