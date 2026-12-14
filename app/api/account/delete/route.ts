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
  const body = await readBody(req);
  const sb = await authClient();
  const { data: ids } = await sb.auth.getUserIdentities();
  if ((ids?.identities ?? []).some((i) => i.provider === "email")) {
    const password = str(body.password, 200);
    const { error: authError } = await sb.auth.signInWithPassword({ email: account.email, password });
    if (authError) return json({ error: "wrong_password", message: "That password isn’t right." }, 400);
  } else {
    // Signed in only through Google or Discord: there is no password, so they confirm by typing their username
    const typed = str(body.confirmUsername, 100).trim().toLowerCase();
    if (!account.profile || typed !== account.profile.username.toLowerCase()) return json({ error: "wrong_username", message: "That isn’t your username." }, 400);
  }
  const { error } = await adminClient().auth.admin.deleteUser(account.userId);
  if (error) {
    console.error("account delete failed", error.status, error.message);
    return json({ error: "delete_failed", message: "We couldn’t delete your account. Try again in a moment." }, 502);
  }
  await sb.auth.signOut();
  return json({ ok: true });
}
