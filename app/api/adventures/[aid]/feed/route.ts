import { NextResponse } from "next/server";
import { getAccount } from "@/lib/accounts/session";
import { feedAfter, feedBefore, isAdventureMember, latestId } from "@/lib/groups/feed";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = (v: string | null) => (v !== null && /^\d+$/.test(v) ? Number(v) : null);

/**
 * The adventure's feed for one of its members, worded for them ("You" for their own Heroes).
 * ?latest=1 gives the newest id, so a sheet starts from there. ?after=<id> gives what is newer, oldest first.
 * ?before=<id>&limit=50 looks back, newest first, one entry for each roll.
 */
export async function GET(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  if (!UUID.test(aid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!(await isAdventureMember(aid, account.userId).catch(() => false))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const q = new URL(req.url).searchParams;
  const now = new Date().toISOString();
  try {
    if (q.get("latest")) return NextResponse.json({ latest: await latestId(aid), now });
    const before = num(q.get("before"));
    if (before !== null) return NextResponse.json({ events: await feedBefore(aid, account.userId, before, num(q.get("limit")) ?? 50), now });
    return NextResponse.json({ events: await feedAfter(aid, account.userId, num(q.get("after")) ?? 0), now });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
