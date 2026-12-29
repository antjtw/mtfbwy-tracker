import { NextResponse } from "next/server";
import { requireGm, requireMemberAccess } from "@/lib/groups/gmAuth";
import { galaxy, getState, listShips, recentJourneys, saveState, type NavState } from "@/lib/nav/server";
import { isServiceLevel } from "@/lib/nav/services";
import { logAdventure } from "@/lib/groups/dashboard";

export const dynamic = "force-dynamic";

/** Where the crew is, its ships and the journeys so far. Players are not told which locked systems the Games Master has opened. */
export async function GET(_req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireMemberAccess(aid);
  if (!gate.ok) return gate.res;
  const [state, ships, journeys] = await Promise.all([getState(aid), listShips(aid), recentJourneys(aid)]);
  return NextResponse.json({ gm: gate.gm, state: gate.gm ? state : { ...state, unlocked: [], serviceOverrides: {}, laneOverrides: {} }, ships, journeys });
}

const SYSTEMS = new Set(galaxy.systems.map((s) => s.id));
const LANES = new Set(galaxy.lanes.map((l) => l.id));

/** The Games Master sets where the crew is, the active ship, the pace, heat, locks, lane changes and local services */
export async function PATCH(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const patch: Partial<NavState> = {};
  if ("currentSystem" in b) {
    if (b.currentSystem !== null && !(typeof b.currentSystem === "string" && SYSTEMS.has(b.currentSystem))) return NextResponse.json({ error: "unknown_system" }, { status: 400 });
    patch.currentSystem = b.currentSystem as string | null;
  }
  if ("shipId" in b) patch.shipId = typeof b.shipId === "string" ? b.shipId : null;
  if (typeof b.pace === "number" && b.pace > 0 && b.pace <= 12) patch.pace = b.pace;
  if (typeof b.heat === "number" && Number.isInteger(b.heat) && b.heat >= 0 && b.heat <= 6) patch.heat = b.heat;
  if (typeof b.showOdds === "boolean") patch.showOdds = b.showOdds;
  if (Array.isArray(b.unlocked)) patch.unlocked = b.unlocked.filter((x): x is string => typeof x === "string" && SYSTEMS.has(x));
  if (b.laneOverrides && typeof b.laneOverrides === "object") {
    const o: NavState["laneOverrides"] = {};
    for (const [k, v] of Object.entries(b.laneOverrides as Record<string, unknown>)) if (LANES.has(k) && (v === "closed" || v === "A" || v === "B" || v === "C" || v === "D")) o[k] = v;
    patch.laneOverrides = o;
  }
  if (b.serviceOverrides && typeof b.serviceOverrides === "object") {
    const o: NavState["serviceOverrides"] = {};
    for (const [k, v] of Object.entries(b.serviceOverrides as Record<string, unknown>)) if (SYSTEMS.has(k) && isServiceLevel(v)) o[k] = v;
    patch.serviceOverrides = o;
  }
  const state = await saveState(aid, patch);
  if (patch.currentSystem) await logAdventure(aid, gate.userId, "nav", { text: `The crew is at ${galaxy.systems.find((s) => s.id === patch.currentSystem)?.name}` });
  return NextResponse.json({ state });
}
