import { NextResponse } from "next/server";
import { getUser, setPackOverrides } from "@/lib/accounts/admin";
import { json, notConfigured, readBody } from "@/lib/accounts/http";
import { requireAdmin } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";

/** Admin only: which add-on packs this account has: { packs: { [packId]: boolean } } */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  if (!(await requireAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await params;
  if (!(await getUser(id))) return json({ error: "not_found" }, 404);
  const body = await readBody(req);
  const packs = body.packs && typeof body.packs === "object" ? (body.packs as Record<string, unknown>) : null;
  if (!packs) return json({ error: "invalid" }, 400);
  await setPackOverrides(id, Object.fromEntries(Object.entries(packs).map(([k, v]) => [k, v === true])));
  return json({ ok: true });
}
