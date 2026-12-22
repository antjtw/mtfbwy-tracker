import { json, notConfigured, readBody } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import type { Action } from "@/lib/groups/adventureState";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

/** What the table shares in this adventure: the Focus, Countdowns, a rest vote and ammunition tracking. Members only. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const { id } = await params;
  const got = await groupStore().sharedState(id, account.userId).catch(() => null);
  return got ? json({ state: got.state, gm: got.gm, electorate: got.electorate, roster: got.roster, me: account.userId }) : json({ error: "forbidden" }, 403);
}

const TYPES = new Set(["focus", "roll", "countdown.add", "countdown.end", "countdown.set", "rest.propose", "rest.vote", "rest.start", "rest.interrupt", "rest.done", "rest.clear", "ammo", "incoming.send", "incoming.clear", "area.open", "area.targets", "area.result", "area.override", "area.clear", "offer.send", "offer.resolve", "offer.withdraw", "assess.set", "assess.clear", "assess.spend", "control.set", "control.end"]);

/** One change: { type, ... }. Returns the new state and a line for each automatic consequence. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const { id } = await params;
  const body = (await readBody(req)) as { type?: unknown };
  if (typeof body.type !== "string" || !TYPES.has(body.type)) return json({ error: "invalid" }, 400);
  try {
    const res = await groupStore().actShared(id, account.userId, body as unknown as Action);
    if (res === "forbidden") return json({ error: "forbidden" }, 403);
    if ("error" in res) return json({ error: res.error }, 400);
    return json({ state: res.state, notes: res.notes });
  } catch (e) {
    console.error("shared state failed", (e as Error).message);
    return json({ error: "server" }, 500);
  }
}
