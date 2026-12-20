import { authClient } from "@/lib/accounts/clients";
import { createProfile, profileFor, usernameTaken } from "@/lib/accounts/db";
import { json, notConfigured, readBody, str, THROTTLED } from "@/lib/accounts/http";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { normaliseUsername, safeNext, usernameProblem } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";

/**
 * Finishes joining after a first sign-in with Google or Discord: a username, which the service itself can't supply, and the
 * optional consent for emails. The same username rules as signing up by email.
 */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  if (tooMany(clientKey(req, "complete"), 10)) return json(THROTTLED, 429);
  const sb = await authClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return json({ error: "signed_out" }, 401);
  // A request body can only be read once, so read it here and use it for everything below
  const body = await readBody(req);
  const next = safeNext(str(body.next, 300), "/");
  if (await profileFor(data.user.id).catch(() => null)) return json({ ok: true, next });

  const username = normaliseUsername(str(body.username, 60));
  const fields: Record<string, string> = {};
  const u = usernameProblem(username);
  if (u) fields.username = u;
  if (!u && (await usernameTaken(username))) fields.username = "This username is already in use";
  if (Object.keys(fields).length) return json({ error: "validation", fields }, 400);

  const made = await createProfile(data.user.id, username, body.emailUpdates === true);
  if (made === "username_taken") return json({ error: "validation", fields: { username: "This username is already in use" } }, 400);
  if (made !== "created") return json({ error: "failed", message: "We couldn’t finish setting up your account. Try again in a moment." }, 502);
  return json({ ok: true, next });
}
