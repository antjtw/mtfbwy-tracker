import { setUsername } from "@/lib/accounts/db";
import { json, notConfigured, readBody, str, THROTTLED } from "@/lib/accounts/http";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { normaliseUsername, usernameProblem } from "@/lib/accounts/rules";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";

/** Changes the signed-in person's username: { username }. Same rules as choosing one; the new name works for logging in straight away. */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account?.profile) return json({ error: "unauthorised" }, 401);
  if (tooMany(`username:${account.userId}`, 6, 60 * 60 * 1000) || tooMany(clientKey(req, "username"), 20)) return json(THROTTLED, 429);
  const username = normaliseUsername(str((await readBody(req)).username, 60));
  const problem = usernameProblem(username);
  if (problem) return json({ error: "validation", fields: { username: problem } }, 400);
  if (username === account.profile.username) return json({ ok: true, username });
  const done = await setUsername(account.userId, username);
  if (done === "username_taken") return json({ error: "validation", fields: { username: "This username is already in use" } }, 400);
  return json({ ok: true, username });
}
