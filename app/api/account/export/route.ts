import { NextResponse } from "next/server";
import { claimedBy, profileFull } from "@/lib/accounts/db";
import { json, notConfigured } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Everything held about the signed-in person, as one JSON file */
export async function GET() {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const [profile, claims] = await Promise.all([profileFull(account.userId), claimedBy(account.userId)]);
  const store = getStore();
  const ids = new Set(claims.map((c) => c.id));
  const characters = (await store.characters()).filter((c) => ids.has(c.player_id));
  const heroes = await Promise.all(characters.map(async (c) => ({ character_id: c.id, hero: await store.hero(c.id) })));
  const body = {
    exportedAt: new Date().toISOString(),
    account: { email: account.email, username: profile?.username ?? null, createdAt: profile?.created_at ?? null },
    emailUpdates: profile ? { optedIn: profile.email_updates, at: profile.email_updates_at, wordingVersion: profile.email_updates_version } : null,
    claimedPlayers: claims,
    characters,
    heroes,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="my-mtfbwy-data.json"', "Cache-Control": "no-store" },
  });
}
