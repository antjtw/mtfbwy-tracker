import { NextResponse } from "next/server";
import { getAccount } from "@/lib/accounts/session";
import { setVital, VITAL_FIELDS, type VitalField } from "@/lib/groups/dashboard";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The adventure's Games Master marks slots on one of its Heroes: { heroId, field: "hp_used" | "wp_used" | "ar_used", value } */
export async function PATCH(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  if (!UUID.test(aid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const access = await groupStore().adventureAccess(aid, account.userId).catch(() => null);
  if (!access?.gm) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const field = (VITAL_FIELDS as readonly string[]).includes(b.field as string) ? (b.field as VitalField) : null;
  if (typeof b.heroId !== "string" || !field || typeof b.value !== "number" || !Number.isInteger(b.value) || b.value < 0 || b.value > 99) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const saved = await setVital(aid, account.userId, b.heroId, field, b.value).catch(() => null);
  if (saved === null) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ heroId: b.heroId, field, value: saved });
}
