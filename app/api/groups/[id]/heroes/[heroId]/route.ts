import { json, notConfigured, readBody } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; heroId: string }> };

/** How a Hero takes part: { active?: boolean, visibility?: "gm" | "group" }. The owner sets both; the Games Master only active. */
export async function PATCH(req: Request, { params }: Ctx) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const { id, heroId } = await params;
  const body = await readBody(req);
  const patch: { active?: boolean; visibility?: "gm" | "group" } = {};
  if (typeof body.active === "boolean") patch.active = body.active;
  if (body.visibility === "gm" || body.visibility === "group") patch.visibility = body.visibility;
  return (await groupStore().updateHero(id, heroId, account.userId, patch, typeof body.adventureId === "string" && /^[0-9a-f-]{36}$/i.test(body.adventureId) ? body.adventureId : undefined)) ? json({ ok: true }) : json({ error: "not_allowed" }, 403);
}

/** Take a Hero out of the group: its owner or the Games Master */
export async function DELETE(_req: Request, { params }: Ctx) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const { id, heroId } = await params;
  return (await groupStore().unassign(id, heroId, account.userId)) ? json({ ok: true }) : json({ error: "not_allowed" }, 403);
}
