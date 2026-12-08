import { json, notConfigured, readBody, str } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

/** The Games Master removes a player: { userId } */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const target = str((await readBody(req)).userId, 60);
  return (await groupStore().remove((await params).id, account.userId, target)) ? json({ ok: true }) : json({ error: "not_allowed" }, 403);
}
