import { authClient } from "@/lib/accounts/clients";
import { json, notConfigured, readBody, str, THROTTLED } from "@/lib/accounts/http";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { emailProblem } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";

/** Sends the activation email again. Same answer whether or not the address has an account. */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const email = str((await readBody(req)).email, 300).trim();
  if (tooMany(clientKey(req, "resend"), 6) || tooMany(`resend-id:${email.toLowerCase()}`, 4)) return json(THROTTLED, 429);
  if (!emailProblem(email)) {
    const sb = await authClient();
    const { error } = await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${new URL(req.url).origin}/auth/callback?flow=verify` } });
    if (error) console.error("resend failed", error.status, error.message);
  }
  return json({ ok: true });
}
