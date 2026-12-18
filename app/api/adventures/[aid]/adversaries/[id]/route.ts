import { NextResponse } from "next/server";
import { deleteAdversary, saveAdversary, type Kind } from "@/lib/groups/adversaries";
import { isUuid, requireGm } from "@/lib/groups/gmAuth";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ aid: string; id: string }> };

/** Replaces one: { kind, name, sheet } */
export async function PUT(req: Request, { params }: Ctx) {
  const { aid, id } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { kind?: unknown; name?: unknown; sheet?: unknown };
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if ((b.kind !== "adversary" && b.kind !== "environment") || !name || name.length > 60) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const item = await saveAdversary(aid, id, b.kind as Kind, name, b.sheet);
  return item ? NextResponse.json({ item }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}

/** Removes one, and its tokens in every scene */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { aid, id } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(id) || !(await deleteAdversary(aid, id))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
