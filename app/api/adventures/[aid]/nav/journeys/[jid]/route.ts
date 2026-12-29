import { NextResponse } from "next/server";
import { isUuid, requireGm, requireMemberAccess } from "@/lib/groups/gmAuth";
import { astroOutcome, feed, getJourney, getState, navigator, rollNext, routeKeyOf, saveJourney, saveState } from "@/lib/nav/server";
import { KINDS, type Kind } from "@/lib/dyad";
import { fmtHours } from "@/lib/nav/format";

export const dynamic = "force-dynamic";

const KIND_VALUES = Object.values(KINDS) as string[];
const name = (id: string | null | undefined) => (id ? navigator().systems.get(id)?.name ?? id : "somewhere");

/**
 * One call, several actions. Anyone in the adventure may cancel a course that has not left and record the Astrogation result.
 * The Games Master departs, rolls the d20 for each stretch, and arrives.
 */
export async function POST(req: Request, { params }: { params: Promise<{ aid: string; jid: string }> }) {
  const { aid, jid } = await params;
  if (!isUuid(jid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const b = (await req.json().catch(() => null)) as { action?: string; kind?: string } | null;
  if (!b?.action) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const open = ["cancel", "astro"].includes(b.action);
  const gate = open ? await requireMemberAccess(aid) : await requireGm(aid);
  if (!gate.ok) return gate.res;
  const j = await getJourney(aid, jid);
  if (!j) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const state = await getState(aid);
  const last = j.route.legs[j.route.legs.length - 1]?.to ?? null;
  const first = j.route.legs[0]?.from ?? null;

  if (b.action === "cancel") {
    if (j.status !== "planned") return NextResponse.json({ error: "The ship has already left." }, { status: 409 });
    return NextResponse.json({ journey: await saveJourney(aid, jid, { status: "cancelled" }) });
  }
  if (b.action === "astro") {
    if (j.status !== "planned" && j.status !== "travelling") return NextResponse.json({ error: "Too late for that." }, { status: 409 });
    if (j.mode !== "ship") return NextResponse.json({ error: "A public service does not need an Astrogation roll." }, { status: 409 });
    if (!b.kind || !KIND_VALUES.includes(b.kind)) return NextResponse.json({ error: "Choose a result." }, { status: 400 });
    const astro = astroOutcome(b.kind as Kind);
    const out = await saveJourney(aid, jid, { progress: { ...j.progress, astro } });
    await feed(aid, gate.userId, `Astrogation roll for the journey to ${name(last)}: ${b.kind.replaceAll("_", " ")}`);
    return NextResponse.json({ journey: out });
  }
  if (b.action === "depart") {
    if (j.status !== "planned") return NextResponse.json({ error: "That course has already left." }, { status: 409 });
    if (j.mode === "ship" && !j.progress.astro) return NextResponse.json({ error: "Record the Astrogation roll first." }, { status: 409 });
    await feed(aid, gate.userId, `${j.mode === "ship" ? "The ship leaves" : "The crew boards a service from"} ${name(first)} for ${name(last)}`);
    return NextResponse.json({ journey: await saveJourney(aid, jid, { status: "travelling" }) });
  }
  if (b.action === "roll") {
    if (j.mode !== "ship") return NextResponse.json({ error: "Public services are not rolled for." }, { status: 409 });
    const r = rollNext(j, state);
    if ("error" in r) return NextResponse.json({ error: r.error }, { status: 409 });
    const row = r.progress.results![r.progress.results!.length - 1];
    await feed(aid, gate.userId, `Hyperspace d20: ${row.d20}${row.total !== row.d20 ? ` (${row.total})` : ""}: ${row.result === "quiet" ? "quiet" : row.sub ? `${row.result}: ${row.sub.title}. ${row.sub.text}` : row.result}`);
    return NextResponse.json({ journey: await saveJourney(aid, jid, { status: r.status, progress: r.progress }) });
  }
  if (b.action === "arrive") {
    if (j.status !== "travelling" && j.status !== "interrupted") return NextResponse.json({ error: "Not under way." }, { status: 409 });
    const to = j.progress.at ?? last;
    const quiet = !j.progress.event && (j.progress.rolled ?? 0) >= 1;
    const total = j.route.totalHours + (Number(j.request.waitHours) || 0) + (j.progress.extraHours ?? 0);
    const rests = Math.floor(j.route.travelHours / 24);
    await saveState(aid, { currentSystem: to });
    await saveJourney(aid, jid, { status: "arrived", ...(quiet && j.mode === "ship" ? { routeKey: routeKeyOf(j.route) } : {}) });
    await feed(aid, gate.userId, `Arrived at ${name(to)} after ${fmtHours(total / state.pace)}. ${rests ? `${rests} full rest${rests === 1 ? "" : "s"} on the way.` : "No full rests on the way."}`);
    return NextResponse.json({ journey: await getJourney(aid, jid), state: await getState(aid) });
  }
  return NextResponse.json({ error: "unknown_action" }, { status: 400 });
}
