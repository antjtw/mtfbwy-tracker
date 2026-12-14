import { authClient } from "@/lib/accounts/clients";
import { createProfile, profileFor, usernameTaken } from "@/lib/accounts/db";
import { json, notConfigured, readBody, str, THROTTLED } from "@/lib/accounts/http";
import { inviteOk } from "@/lib/accounts/invite";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { normaliseUsername, safeNext, usernameProblem } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";

/**
 * Finishes joining after a first sign-in with Google or Discord: a username and, in the closed beta, the invite code, which
 * the service itself can't supply. The same rules as signing up by email, so signing in this way isn't a way round them.
 */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  if (tooMany(clientKey(req, "complete"), 10)) return json(THROTTLED, 429);
  const sb = await authClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return json({ error: "signed_out" }, 401);
  const next = safeNext(str((await readBody(req)).next, 300), "/");
  if (await profileFor(data.user.id).catch(() => null)) return json({ ok: true, next });

  const body = await readBody(req);
  const username = normaliseUsername(str(body.username, 60));
  const invite = str(body.invite, 100);
  const fields: Record<string, string> = {};
  const u = usernameProblem(username);
  if (u) fields.username = u;
  if (!inviteOk(invite)) fields.invite = invite.trim() ? "That invite code isn’t right" : "Enter your invite code";
  if (!u && (await usernameTaken(username))) fields.username = "That username is taken";
  if (Object.keys(fields).length) return json({ error: "validation", fields }, 400);

  const made = await createProfile(data.user.id, username, body.emailUpdates === true);
  if (made === "username_taken") return json({ error: "validation", fields: { username: "That username is taken" } }, 400);
  if (made !== "created") return json({ error: "failed", message: "We couldn’t finish setting up your account. Try again in a moment." }, 502);
  return json({ ok: true, next });
}
