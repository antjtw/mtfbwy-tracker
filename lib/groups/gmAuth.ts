import { NextResponse } from "next/server";
import { getAccount } from "@/lib/accounts/session";
import { isAdventureMember } from "@/lib/groups/feed";
import { groupStore } from "@/lib/groups/store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

type Gate = { ok: true; userId: string } | { ok: false; res: NextResponse };

/** For routes only an adventure's Games Master may use */
export async function requireGm(aid: string): Promise<Gate> {
  const account = await getAccount();
  if (!account) return { ok: false, res: NextResponse.json({ error: "unauthorised" }, { status: 401 }) };
  if (!isUuid(aid)) return { ok: false, res: NextResponse.json({ error: "not_found" }, { status: 404 }) };
  const access = await groupStore().adventureAccess(aid, account.userId).catch(() => null);
  if (!access?.gm) return { ok: false, res: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  return { ok: true, userId: account.userId };
}

/** For routes anyone in the adventure may use: its Games Master, or the owner of a Hero active in it (not everyone in its group) */
export async function requireMember(aid: string): Promise<Gate> {
  const account = await getAccount();
  if (!account) return { ok: false, res: NextResponse.json({ error: "unauthorised" }, { status: 401 }) };
  if (!isUuid(aid) || !(await isAdventureMember(aid, account.userId).catch(() => false))) return { ok: false, res: NextResponse.json({ error: "not_found" }, { status: 404 }) };
  return { ok: true, userId: account.userId };
}

/** Like requireMember, and says whether the member is the adventure's Games Master */
export async function requireMemberAccess(aid: string): Promise<{ ok: true; userId: string; gm: boolean } | { ok: false; res: NextResponse }> {
  const gate = await requireMember(aid);
  if (!gate.ok) return gate;
  const access = await groupStore().adventureAccess(aid, gate.userId).catch(() => null);
  return { ok: true, userId: gate.userId, gm: access?.gm === true };
}
