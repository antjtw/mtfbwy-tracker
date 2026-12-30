import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { isOwnedHeroId } from "@/lib/accounts/heroStore";
import { cleanRollFact, logRollStep } from "@/lib/groups/feed";

export const dynamic = "force-dynamic";

/**
 * A Hero's owner reports a step of a roll from the sheet: { characterId, key, step, fact }. The facts are checked here and the server
 * writes the words. Does nothing for a Hero that is in no current adventure.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const key = typeof b.key === "string" && /^[\w:-]{4,80}$/.test(b.key) ? b.key : null;
  const step = typeof b.step === "number" && Number.isInteger(b.step) && b.step >= 1 && b.step <= 30 ? b.step : null;
  if (typeof b.characterId !== "string" || !isOwnedHeroId(b.characterId) || !key || !step) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const access = await accessFor(b.characterId);
  if (!access?.userId) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const ch = await access.store.character(b.characterId);
  if (!ch) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const hero = await access.store.hero(b.characterId).catch(() => null);
  const portrait = hero?.identity?.portrait;
  const avatar = typeof portrait === "string" && /^\/portraits\/[a-z0-9-]+\.(png|jpe?g|webp)$/.test(portrait) ? portrait : null;
  const fact = cleanRollFact(b.fact, { name: ch.name, owner: access.userId });
  if (!fact) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const logged = await logRollStep(b.characterId, access.userId, ch.name, avatar, key, step, fact).catch(() => false);
  return NextResponse.json({ ok: true, logged });
}
