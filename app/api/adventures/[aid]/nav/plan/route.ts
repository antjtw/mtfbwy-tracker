import { NextResponse } from "next/server";
import { requireMemberAccess } from "@/lib/groups/gmAuth";
import { getState, listShips } from "@/lib/nav/server";
import { planOptions, type PlanBody } from "@/lib/nav/plan";

export const dynamic = "force-dynamic";

/** Route options for a request. Everyone in the adventure may plan; nothing is saved. */
export async function POST(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireMemberAccess(aid);
  if (!gate.ok) return gate.res;
  const body = (await req.json().catch(() => null)) as PlanBody | null;
  if (!body) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const [state, ships] = await Promise.all([getState(aid), listShips(aid)]);
  const out = planOptions(body, state, ships);
  if ("error" in out) return NextResponse.json({ error: out.error }, { status: 422 });
  const showOdds = gate.gm || state.showOdds;
  return NextResponse.json({ options: out.options.map((o) => (showOdds ? o : { ...o, odds: undefined })), showOdds, pace: state.pace });
}
