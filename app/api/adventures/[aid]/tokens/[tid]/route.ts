import { NextResponse } from "next/server";
import { isUuid, requireGm, requireMemberAccess } from "@/lib/groups/gmAuth";
import { logAdventure } from "@/lib/groups/dashboard";
import { MAX_COORD, moveToken, removeMarker, setTokenLook, type LookPatch } from "@/lib/groups/tokens";
import { cleanConditions } from "@/lib/vtt/conditions";
import { isTokenSize } from "@/lib/vtt/sizes";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ aid: string; tid: string }> };

const coord = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_COORD ? Math.round(v * 10) / 10 : null);

/** Moves a token: { x, y } in map pixels. The Games Master may move any; a player only their own Hero. */
export async function PATCH(req: Request, { params }: Ctx) {
  const { aid, tid } = await params;
  const gate = await requireMemberAccess(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(tid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { x?: unknown; y?: unknown; conditions?: unknown; facing?: unknown; numbered?: unknown; size?: unknown };

  // How it looks: a condition (Games Master), a facing, numbers on or off (Games Master)
  if ("conditions" in b || "facing" in b || "numbered" in b || "size" in b) {
    const look: LookPatch = {};
    if ("conditions" in b) {
      const list = cleanConditions(b.conditions);
      if (!list) return NextResponse.json({ error: "invalid", field: "conditions" }, { status: 400 });
      look.conditions = list;
    }
    if ("size" in b) {
      if (!isTokenSize(b.size)) return NextResponse.json({ error: "invalid", field: "size" }, { status: 400 });
      look.size = b.size;
    }
    if ("facing" in b) {
      if (typeof b.facing !== "number" || !Number.isFinite(b.facing)) return NextResponse.json({ error: "invalid", field: "facing" }, { status: 400 });
      look.facing = b.facing;
    }
    if ("numbered" in b) {
      if (typeof b.numbered !== "boolean") return NextResponse.json({ error: "invalid", field: "numbered" }, { status: 400 });
      look.numbered = b.numbered;
    }
    const res = await setTokenLook(aid, tid, gate.userId, gate.gm, look).catch(() => ({ ok: false as const }));
    if (!res.ok) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    if (res.conditionsChanged) await logAdventure(aid, gate.userId, "condition", { name: res.label, conditions: res.conditions });
    return NextResponse.json({ ok: true });
  }

  const x = coord(b.x);
  const y = coord(b.y);
  if (x === null || y === null) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const ok = await moveToken(aid, tid, gate.userId, gate.gm, x, y).catch(() => false);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "forbidden" }, { status: 403 });
}

/** The Games Master removes one of their markers */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { aid, tid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(tid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return (await removeMarker(aid, tid)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
