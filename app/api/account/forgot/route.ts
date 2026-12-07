import { authClient } from "@/lib/accounts/clients";
import { emailFor } from "@/lib/accounts/identify";
import { json, notConfigured, readBody, str, THROTTLED } from "@/lib/accounts/http";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";


export const dynamic = "force-dynamic";

/** Sends a reset email if the account exists. The answer is identical either way, for usernames and for resends too. */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const identifier = str((await readBody(req)).identifier, 300).trim();
  if (tooMany(clientKey(req, "forgot"), 6) || tooMany(`forgot-id:${identifier.toLowerCase()}`, 4)) return json(THROTTLED, 429);
  const email = identifier ? await emailFor(identifier) : null;
  if (email) {
    const sb = await authClient();
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${new URL(req.url).origin}/auth/callback?flow=reset` });
    if (error) console.error("reset email failed", error.status, error.message);
  }
  return json({ ok: true });
}
