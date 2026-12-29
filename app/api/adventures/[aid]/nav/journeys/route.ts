import { NextResponse } from "next/server";
import { requireMemberAccess } from "@/lib/groups/gmAuth";
import { createJourney, feed, getState, listShips, navigator } from "@/lib/nav/server";
import { planOptions, type PlanBody } from "@/lib/nav/plan";
import { fmtHours } from "@/lib/nav/format";

export const dynamic = "force-dynamic";

/** Set a course. The server works the route out again and saves its own answer, whatever the browser showed. Anyone in the adventure may propose one. */
export async function POST(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireMemberAccess(aid);
  if (!gate.ok) return gate.res;
  const body = (await req.json().catch(() => null)) as (PlanBody & { choice?: number }) | null;
  if (!body) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const [state, ships] = await Promise.all([getState(aid), listShips(aid)]);
  const out = planOptions(body, state, ships);
  if ("error" in out) return NextResponse.json({ error: out.error }, { status: 422 });
  const pick = out.options[Math.max(0, Math.min(out.options.length - 1, Number(body.choice) || 0))];
  const mode = body.mode === "service" ? "service" : "ship";
  const journey = await createJourney(aid, gate.userId, { shipId: out.ship?.id ?? null, mode, request: { from: body.from ?? state.currentSystem, to: body.to, via: body.via ?? [], avoid: body.avoid ?? {}, waitHours: pick.waitHours ?? 0 }, route: pick.route });
  const nav = navigator();
  const to = nav.systems.get(body.to!)?.name;
  await feed(aid, gate.userId, `Course proposed to ${to}: ${fmtHours(pick.totalWithWaits / state.pace)}${out.ship ? ` in the ${out.ship.name}` : " by public service"}`);
  return NextResponse.json({ journey });
}
