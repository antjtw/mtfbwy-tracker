import { json, notConfigured, readBody, str } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { looksLikeInviteCode } from "@/lib/groups/rules";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

/** Join from an invite link: { code, heroId? }. Joining again is fine and changes nothing. */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const body = await readBody(req);
  const code = str(body.code, 40).trim().toLowerCase();
  const heroId = str(body.heroId, 80).trim() || null;
  if (!looksLikeInviteCode(code)) return json({ error: "no_group", message: "That invite link isn’t right." }, 404);
  const result = await groupStore().join(code, account.userId, heroId);
  if (result === "no_group") return json({ error: "no_group", message: "That invite link isn’t right, or it has been replaced." }, 404);
  if (result === "not_your_hero") return json({ error: "not_your_hero", message: "Choose one of your own Heroes." }, 400);
  return json({ id: result.groupId, joined: result.joined });
}
