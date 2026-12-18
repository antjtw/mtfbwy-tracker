import { NextResponse } from "next/server";
import { isUuid, requireGm, requireMemberAccess } from "@/lib/groups/gmAuth";
import { MAX_COORD, moveToken, removeMarker } from "@/lib/groups/tokens";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ aid: string; tid: string }> };

const coord = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_COORD ? Math.round(v * 10) / 10 : null);

/** Moves a token: { x, y } in map pixels. The Games Master may move any; a player only their own Hero. */
export async function PATCH(req: Request, { params }: Ctx) {
  const { aid, tid } = await params;
  const gate = await requireMemberAccess(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(tid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { x?: unknown; y?: unknown };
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
