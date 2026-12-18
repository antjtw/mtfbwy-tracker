import { NextResponse } from "next/server";
import { isUuid, requireGm } from "@/lib/groups/gmAuth";
import { getScene } from "@/lib/groups/scenes";
import { addMarkers, tokensForScene, validColour } from "@/lib/groups/tokens";
import { isTokenSize } from "@/lib/vtt/sizes";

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
  const b = (await req.json().catch(() => ({}))) as { label?: unknown; colour?: unknown; quantity?: unknown; numbered?: unknown; size?: unknown };
  const label = typeof b.label === "string" ? b.label.trim() : "";
  const quantity = b.quantity === undefined ? 1 : b.quantity;
  if (!label || label.length > 24 || !validColour(b.colour)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) return NextResponse.json({ error: "invalid", field: "quantity" }, { status: 400 });
  if (b.numbered !== undefined && typeof b.numbered !== "boolean") return NextResponse.json({ error: "invalid", field: "numbered" }, { status: 400 });
  if (b.size !== undefined && !isTokenSize(b.size)) return NextResponse.json({ error: "invalid", field: "size" }, { status: 400 });
  if (!(await addMarkers(aid, sid, label, b.colour, quantity, b.numbered === true, b.size ?? "medium"))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ tokens: await tokensForScene(aid, sid, gate.userId, true) });
}
