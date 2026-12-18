import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { isOwnedHeroId } from "@/lib/accounts/heroStore";
import { logForHero } from "@/lib/groups/dashboard";

export const dynamic = "force-dynamic";

/** A Hero's owner reports a roll from the sheet so it shows in the adventure's feed: { characterId, text } */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = typeof b.text === "string" ? b.text.trim().slice(0, 300) : "";
  if (typeof b.characterId !== "string" || !isOwnedHeroId(b.characterId) || !text) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const access = await accessFor(b.characterId);
  if (!access?.userId) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const ch = await access.store.character(b.characterId);
  if (!ch) return NextResponse.json({ error: "not_found" }, { status: 404 });
  await logForHero(b.characterId, access.userId, "roll", { name: ch.name, text });
  return NextResponse.json({ ok: true });
}
