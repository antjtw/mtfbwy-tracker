import { NextResponse } from "next/server";
import { setHpMarked } from "@/lib/groups/adversaries";
import { isUuid, requireGm } from "@/lib/groups/gmAuth";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ aid: string; tid: string }> };

/** Sets the HP slots marked on a placed adversary: { marked } (kept between 0 and its HP) */
export async function PATCH(req: Request, { params }: Ctx) {
  const { aid, tid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(tid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { marked?: unknown };
  if (typeof b.marked !== "number" || !Number.isInteger(b.marked)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const marked = await setHpMarked(aid, tid, b.marked);
  return marked === null ? NextResponse.json({ error: "not_found" }, { status: 404 }) : NextResponse.json({ marked });
}
