import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { isOwnedHeroId } from "@/lib/accounts/heroStore";
import { getAccount } from "@/lib/accounts/session";
import { getRole } from "@/lib/auth";
import { logAdventure } from "@/lib/groups/dashboard";
import { groupStore } from "@/lib/groups/store";
import { getStore } from "@/lib/store";
import { KINDS } from "@/lib/dyad";
import { despairPool, MAX_DESPAIR, NO_ADVENTURE } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Every pool's despair (anyone signed in; players only ever see their own pool on screen) */
export async function GET() {
  if (!(await getRole()) && !(await getAccount())) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  return NextResponse.json(await getStore().despair());
}

const ADVENTURE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GM only: { adventure, value }. An adventure's own pool is set by that adventure's Games Master; the old named pools by the GM code. */
export async function PATCH(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const { adventure, value } = body;
  let gmActor: string | null = null;
  if (typeof adventure === "string" && ADVENTURE_ID.test(adventure)) {
    const account = await getAccount();
    if (!account) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
    const access = await groupStore().adventureAccess(adventure, account.userId).catch(() => null);
    if (!access?.gm) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    gmActor = account.userId;
  } else {
    const role = await getRole();
    if (!role) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
    if (role !== "gm") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (typeof adventure !== "string" || !adventure.trim() || adventure.length > 100) {
    return NextResponse.json({ error: "invalid_adventure" }, { status: 400 });
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_DESPAIR) {
    return NextResponse.json({ error: "invalid_value" }, { status: 400 });
  }
  const before = gmActor ? ((await getStore().despair())[adventure] ?? 0) : 0;
  const saved = await getStore().setDespair(adventure, value);
  if (gmActor) await logAdventure(adventure, gmActor, "despair", { source: "gm", delta: saved - before, value: saved });
  return NextResponse.json({ adventure, value: saved });
}

const int = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);

/**
 * A player (or the GM) adds Despair from a roll: { characterId, delta (1 to 3), rollId, balance, despair, modifier, penalty, kind, wpDelta }.
 * The pool is worked out from the character, never taken from the client. A repeated rollId adds nothing.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const delta = int(b.delta, 1, 3);
  const balance = int(b.balance, 1, 12);
  const despair = int(b.despair, 1, 12);
  const modifier = int(b.modifier, -99, 99);
  const penalty = int(b.penalty, 0, 12);
  const wpDelta = int(b.wpDelta, -12, 12);
  const rollId = typeof b.rollId === "string" && /^[A-Za-z0-9_-]{8,80}$/.test(b.rollId) ? b.rollId : null;
  const kind = typeof b.kind === "string" && (Object.values(KINDS) as string[]).includes(b.kind) ? b.kind : null;
  if (!delta || !balance || !despair || modifier === null || penalty === null || wpDelta === null || !rollId || !kind || typeof b.characterId !== "string") {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const store = getStore();
  // A Hero on an account feeds the shared pool of the adventure it is playing in. In a past adventure, or in none, the roll still resolves and nothing is recorded.
  if (isOwnedHeroId(b.characterId)) {
    const access = await accessFor(b.characterId);
    if (!access) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
    if (!(await access.store.character(b.characterId))) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const pool = await groupStore().poolForHero(b.characterId).catch(() => null);
    const pools = await store.despair();
    if (!pool) return NextResponse.json({ adventure: NO_ADVENTURE, value: pools[NO_ADVENTURE] ?? 0, clamped: false, applied: false });
    if (!pool.current) return NextResponse.json({ adventure: pool.adventureId, value: pools[pool.adventureId] ?? 0, clamped: false, applied: false });
    try {
      const res = await store.addDespair({ rollId, characterId: b.characterId, adventure: pool.adventureId, delta, balance, despair, modifier, penalty, kind, wpDelta });
      return NextResponse.json({ adventure: pool.adventureId, ...res });
    } catch {
      return NextResponse.json({ error: "save_failed" }, { status: 500 });
    }
  }
  const role = await getRole();
  if (!role) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const character = await store.character(b.characterId);
  if (!character) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const adventure = despairPool(character);
  try {
    const res = await store.addDespair({ rollId, characterId: character.id, adventure, delta, balance, despair, modifier, penalty, kind, wpDelta });
    return NextResponse.json({ adventure, ...res });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}
