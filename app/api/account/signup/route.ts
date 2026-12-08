import { authClient } from "@/lib/accounts/clients";
import { createProfile, usernameTaken } from "@/lib/accounts/db";
import { inviteOk } from "@/lib/accounts/invite";
import { json, notConfigured, readBody, str, THROTTLED } from "@/lib/accounts/http";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { emailProblem, normaliseUsername, safeNext, passwordMessage, usernameProblem, maskEmail } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";

/** Sign up. Always ends on "check your email" so the answer never says whether an address already has an account. */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  if (tooMany(clientKey(req, "signup"), 6)) return json(THROTTLED, 429);
  const body = await readBody(req);
  const username = normaliseUsername(str(body.username, 60));
  const email = str(body.email, 300).trim();
  const password = str(body.password, 200);
  const emailUpdates = body.emailUpdates === true;
  const invite = str(body.invite, 100);
  const next = safeNext(str(body.next, 300), "");

  const fields: Record<string, string> = {};
  const u = usernameProblem(username);
  if (u) fields.username = u;
  const e = emailProblem(email);
  if (e) fields.email = e;
  const p = passwordMessage(password);
  if (p) fields.password = p;
  if (!inviteOk(invite)) fields.invite = invite.trim() ? "That invite code isn’t right" : "Enter your invite code";
  if (!u && (await usernameTaken(username))) fields.username = "That username is taken";
  if (Object.keys(fields).length) return json({ error: "validation", fields }, 400);

  const sb = await authClient();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${new URL(req.url).origin}/auth/callback?flow=verify${next ? `&next=${encodeURIComponent(next)}` : ""}`, data: { username } },
  });
  if (error && !/already|registered/i.test(error.message)) {
    console.error("signup failed", error.status, error.message);
    return json({ error: "signup_failed", message: "We couldn’t create the account. Try again in a moment." }, 502);
  }
  if (data?.user) {
    const made = await createProfile(data.user.id, username, emailUpdates);
    if (made === "username_taken") return json({ error: "validation", fields: { username: "That username is taken" } }, 400);
  }
  return json({ ok: true, maskedEmail: maskEmail(email) });
}
