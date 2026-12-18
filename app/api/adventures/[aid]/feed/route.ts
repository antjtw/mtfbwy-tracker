import { NextResponse } from "next/server";
import { getAccount } from "@/lib/accounts/session";
import { feedSince, isAdventureMember } from "@/lib/groups/dashboard";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The adventure's roll feed, for its members. ?after=<id> returns only newer entries. */
export async function GET(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  if (!UUID.test(aid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!(await isAdventureMember(aid, account.userId).catch(() => false))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const after = new URL(req.url).searchParams.get("after");
  const n = after === null ? null : Number(after);
  const entries = await feedSince(aid, n !== null && Number.isInteger(n) && n >= 0 ? n : null).catch(() => []);
  return NextResponse.json({ entries });
}
