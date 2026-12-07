import { adminClient, authClient } from "@/lib/accounts/clients";
import { json, notConfigured, readBody, str, THROTTLED } from "@/lib/accounts/http";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";

/**
 * Deletes the account after checking the password again. The login, profile and claims go (the claimed player
 * slots become free again). Heroes and rolls belong to the game and stay; the person can ask for those to be removed.
 */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  if (tooMany(`delete:${account.userId}`, 5) || tooMany(clientKey(req, "delete"), 8)) return json(THROTTLED, 429);
  const password = str((await readBody(req)).password, 200);
  const sb = await authClient();
  const { error: authError } = await sb.auth.signInWithPassword({ email: account.email, password });
  if (authError) return json({ error: "wrong_password", message: "That password isn’t right." }, 400);
  const { error } = await adminClient().auth.admin.deleteUser(account.userId);
  if (error) {
    console.error("account delete failed", error.status, error.message);
    return json({ error: "delete_failed", message: "We couldn’t delete your account. Try again in a moment." }, 502);
  }
  await sb.auth.signOut();
  return json({ ok: true });
}
