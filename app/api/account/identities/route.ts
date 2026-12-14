import { authClient } from "@/lib/accounts/clients";
import { json, notConfigured, readBody, str } from "@/lib/accounts/http";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";

/** Disconnects a sign-in method: { provider }. The last one can't be removed, or the account would have no way in. */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  if (tooMany(clientKey(req, "identities"), 20)) return json({ error: "throttled", message: "Too many tries. Wait a few minutes and try again." }, 429);
  const provider = str((await readBody(req)).provider, 40);
  const sb = await authClient();
  const { data } = await sb.auth.getUserIdentities();
  const all = data?.identities ?? [];
  const target = all.find((i) => i.provider === provider);
  if (!target) return json({ error: "not_found", message: "That isn’t connected." }, 404);
  if (all.length < 2) return json({ error: "last_method", message: "That’s the only way you can sign in, so it has to stay. Connect another first." }, 400);
  const { error } = await sb.auth.unlinkIdentity(target);
  if (error) {
    console.error("unlink failed", error.status, error.message);
    return json({ error: "failed", message: "We couldn’t disconnect that. Try again in a moment." }, 502);
  }
  return json({ ok: true });
}
