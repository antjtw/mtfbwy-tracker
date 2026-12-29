import { NextResponse } from "next/server";
import { isUuid, requireGm } from "@/lib/groups/gmAuth";
import { deleteShip, updateShip } from "@/lib/nav/server";
import { readShip } from "@/lib/nav/shipInput";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ aid: string; sid: string }> }) {
  const { aid, sid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(sid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const ship = readShip(await req.json().catch(() => null));
  if ("error" in ship) return NextResponse.json({ error: ship.error }, { status: 400 });
  const row = await updateShip(aid, sid, ship);
  return row ? NextResponse.json({ ship: row }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ aid: string; sid: string }> }) {
  const { aid, sid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(sid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return (await deleteShip(aid, sid)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
