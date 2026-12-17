import { json, notConfigured, readBody } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { cleanGroup, groupOnlyProblems } from "@/lib/groups/rules";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

/** The Games Master changes the group's details: { title, year, era, blurb } */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const { id } = await params;
  const body = await readBody(req);
  const fields = groupOnlyProblems(body);
  if (Object.keys(fields).length) return json({ error: "validation", fields }, 400);
  try {
    const ok = await groupStore().update(id, account.userId, cleanGroup(body));
    return ok ? json({ ok: true }) : json({ error: "forbidden", message: "Only the Games Master can change this group." }, 403);
  } catch (e) {
    console.error("group update failed", (e as Error).message);
    return json({ error: "server", message: "We couldn’t save that. Try again in a moment." }, 500);
  }
}

/** The Games Master disbands the group. Heroes stay with their owners. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const { id } = await params;
  try {
    const ok = await groupStore().disband(id, account.userId);
    return ok ? json({ ok: true }) : json({ error: "forbidden", message: "Only the Games Master can disband this group." }, 403);
  } catch (e) {
    console.error("group disband failed", (e as Error).message);
    return json({ error: "server", message: "We couldn’t disband the group. Try again in a moment." }, 500);
  }
}
