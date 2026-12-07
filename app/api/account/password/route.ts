import { authClient } from "@/lib/accounts/clients";
import { json, notConfigured, readBody, str } from "@/lib/accounts/http";
import { passwordProblems } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";

/** Sets a new password for the person who arrived from a reset link (they hold a short recovery session), then signs them out. */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const password = str((await readBody(req)).password, 200);
  const problems = passwordProblems(password);
  if (problems.length) return json({ error: "validation", fields: { password: `Password needs: ${problems.join(", ").toLowerCase()}` } }, 400);
  const sb = await authClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return json({ error: "link_expired", message: "That link has expired. Ask for a new one." }, 401);
  const { error } = await sb.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return json({ error: "validation", fields: { password: "Choose a password you haven’t used before" } }, 400);
    console.error("password update failed", error.status, error.message);
    return json({ error: "update_failed", message: "We couldn’t change your password. Try again." }, 502);
  }
  await sb.auth.signOut();
  return json({ ok: true });
}
