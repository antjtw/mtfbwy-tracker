import { NextResponse } from "next/server";
import { listAdversaries, saveAdversary, type Kind } from "@/lib/groups/adversaries";
import { requireGm } from "@/lib/groups/gmAuth";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ aid: string }> };

const isKind = (v: unknown): v is Kind => v === "adversary" || v === "environment";

export async function GET(req: Request, { params }: Ctx) {
  const { aid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  const kind = new URL(req.url).searchParams.get("kind");
  return NextResponse.json({ items: await listAdversaries(aid, isKind(kind) ? kind : undefined) });
}

/** Creates one: { kind, name (up to 60 characters), sheet } */
export async function POST(req: Request, { params }: Ctx) {
  const { aid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  const b = (await req.json().catch(() => ({}))) as { kind?: unknown; name?: unknown; sheet?: unknown };
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!isKind(b.kind) || !name || name.length > 60) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const item = await saveAdversary(aid, null, b.kind, name, b.sheet);
  return item ? NextResponse.json({ item }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
