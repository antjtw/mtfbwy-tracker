import { NextResponse } from "next/server";
import { isUuid, requireGm } from "@/lib/groups/gmAuth";
import { getScene } from "@/lib/groups/scenes";
import { addMarker, tokensForScene, validColour } from "@/lib/groups/tokens";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ aid: string; sid: string }> };

/** The Games Master's view of a scene's tokens (for the scene editor) */
export async function GET(_req: Request, { params }: Ctx) {
  const { aid, sid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(sid) || !(await getScene(aid, sid))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ tokens: await tokensForScene(aid, sid, gate.userId, true) });
}

/** Adds a marker token: { label (up to 24 characters), colour "#rrggbb" } */
export async function POST(req: Request, { params }: Ctx) {
  const { aid, sid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(sid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { label?: unknown; colour?: unknown };
  const label = typeof b.label === "string" ? b.label.trim() : "";
  if (!label || label.length > 24 || !validColour(b.colour)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!(await addMarker(aid, sid, label, b.colour))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ tokens: await tokensForScene(aid, sid, gate.userId, true) });
}
