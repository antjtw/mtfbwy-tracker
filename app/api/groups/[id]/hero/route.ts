import { json, notConfigured, readBody, str } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

/** Bring one of your Heroes to a group you are in, or none: { heroId } */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const { id } = await params;
  const body = await readBody(req);
  const heroId = str(body.heroId, 80).trim() || null;
  const adventureId = str(body.adventureId, 40).trim();
  const result = await groupStore().setHero(id, account.userId, heroId, /^[0-9a-f-]{36}$/i.test(adventureId) ? adventureId : undefined);
  if (result === "not_your_hero") return json({ error: "not_your_hero", message: "Choose one of your own Heroes." }, 400);
  return result ? json({ ok: true }) : json({ error: "not_found" }, 404);
}
