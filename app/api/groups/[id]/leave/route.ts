import { json, notConfigured } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

/** Leave a group (the Games Master can't leave their own) */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  return (await groupStore().leave((await params).id, account.userId)) ? json({ ok: true }) : json({ error: "not_allowed" }, 400);
}
