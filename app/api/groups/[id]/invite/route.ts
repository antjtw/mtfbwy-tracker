import { json, notConfigured } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

/** The Games Master replaces the invite link; the old one stops working */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const code = await groupStore().resetInvite((await params).id, account.userId);
  return code ? json({ code }) : json({ error: "forbidden" }, 403);
}
