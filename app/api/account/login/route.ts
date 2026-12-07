import { authClient } from "@/lib/accounts/clients";
import { emailFor } from "@/lib/accounts/identify";
import { profileFor } from "@/lib/accounts/db";
import { BAD_LOGIN, json, notConfigured, readBody, str, THROTTLED } from "@/lib/accounts/http";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { safeNext, maskEmail } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const body = await readBody(req);
  const identifier = str(body.identifier, 300).trim();
  const password = str(body.password, 200);
  if (tooMany(clientKey(req, "login"), 10) || tooMany(`login-id:${identifier.toLowerCase()}`, 10)) return json(THROTTLED, 429);
  if (!identifier || !password) return json(BAD_LOGIN, 401);

  let email: string | null;
  try {
    email = await emailFor(identifier);
  } catch (e) {
    console.error("login lookup failed", (e as Error).message);
    return json({ error: "server", message: "Something went wrong on our side, not with your details. Try again in a moment." }, 500);
  }
  if (!email) return json(BAD_LOGIN, 401); // same answer whether or not the account exists
  const sb = await authClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    // Supabase only says "not confirmed" once the password is right, so this doesn't leak who has an account
    if (error.code === "email_not_confirmed") return json({ error: "unverified", maskedEmail: maskEmail(email), message: "Check your email and follow the link to activate your account." }, 403);
    return json(BAD_LOGIN, 401);
  }
  // Right password, but an admin has suspended the account: sign straight back out
  const { data: signedIn } = await sb.auth.getUser();
  const profile = signedIn.user ? await profileFor(signedIn.user.id).catch(() => null) : null;
  if (profile?.status === "suspended") {
    await sb.auth.signOut();
    return json({ error: "suspended", message: "This account has been suspended. Contact the GM if you think that’s a mistake." }, 403);
  }
  return json({ ok: true, next: safeNext(str(body.next, 300)) });
}
