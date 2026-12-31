import { NextResponse } from "next/server";
import { getAccount } from "@/lib/accounts/session";
import { dashboardHeroes, isAdventureGm } from "@/lib/groups/gmOverview";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The Games Master's dashboard: every active Hero's vitals, A to Z. Only for the adventure's Games Master. */
export async function GET(_req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  if (!UUID.test(aid) || !(await isAdventureGm(aid, account.userId))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    return NextResponse.json({ heroes: await dashboardHeroes(aid) });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
