import { claimPlayer, claimedBy, unclaimedPlayers } from "@/lib/accounts/db";
import { json, notConfigured, readBody, str, THROTTLED } from "@/lib/accounts/http";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { getAccount } from "@/lib/accounts/session";
import { roleForCode } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Slots still open to claim, and the ones this account already has */
export async function GET() {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const [open, mine] = await Promise.all([unclaimedPlayers(), claimedBy(account.userId)]);
  return json({ open, mine });
}

/** Claim an old player slot: needs the old passcode once, and the slot must still be free. */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  if (tooMany(clientKey(req, "claim"), 8) || tooMany(`claim-user:${account.userId}`, 8)) return json(THROTTLED, 429);
  const body = await readBody(req);
  if (!roleForCode(str(body.code, 100))) return json({ error: "invalid_code", message: "That passcode isn’t right." }, 400);
  const result = await claimPlayer(account.userId, str(body.playerId, 100));
  if (result === "claimed") return json({ ok: true });
  if (result === "no_such_player") return json({ error: "no_such_player", message: "We couldn’t find that player." }, 404);
  return json({ error: "already_claimed", message: "Someone has already claimed that player. If it’s yours, ask the GM." }, 409);
}
