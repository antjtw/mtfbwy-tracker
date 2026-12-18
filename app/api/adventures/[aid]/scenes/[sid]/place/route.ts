import { NextResponse } from "next/server";
import { inScene, placeAdversary } from "@/lib/groups/adversaries";
import { isUuid, requireGm } from "@/lib/groups/gmAuth";
import { getScene } from "@/lib/groups/scenes";
import { tokensForScene } from "@/lib/groups/tokens";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ aid: string; sid: string }> };

/** Everything placed in a scene from the adversary and environment lists, with its sheet */
export async function GET(_req: Request, { params }: Ctx) {
  const { aid, sid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(sid) || !(await getScene(aid, sid))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ items: await inScene(aid, sid) });
}

/** Places tokens: { adversaryId, quantity 1..100, numbered } */
export async function POST(req: Request, { params }: Ctx) {
  const { aid, sid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(sid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { adversaryId?: unknown; quantity?: unknown; numbered?: unknown };
  const quantity = b.quantity === undefined ? 1 : b.quantity;
  if (typeof b.adversaryId !== "string" || !isUuid(b.adversaryId)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) return NextResponse.json({ error: "invalid", field: "quantity" }, { status: 400 });
  if (!(await placeAdversary(aid, sid, b.adversaryId, quantity, b.numbered === true))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ items: await inScene(aid, sid), tokens: await tokensForScene(aid, sid, gate.userId, true) });
}
