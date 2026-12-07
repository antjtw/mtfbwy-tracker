import { setEmailUpdates } from "@/lib/accounts/db";
import { json, notConfigured, readBody } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const body = await readBody(req);
  if (typeof body.emailUpdates !== "boolean") return json({ error: "bad_request" }, 400);
  await setEmailUpdates(account.userId, body.emailUpdates);
  return json({ ok: true });
}
