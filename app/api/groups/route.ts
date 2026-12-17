import { json, notConfigured, readBody } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { cleanGroup, groupOnlyProblems } from "@/lib/groups/rules";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

/** Make an adventure group: { title, year, era, blurb }. The creator becomes its Games Master. */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const body = await readBody(req);
  const fields = groupOnlyProblems(body);
  if (Object.keys(fields).length) return json({ error: "validation", fields }, 400);
  try {
    const id = await groupStore().create(account.userId, cleanGroup(body));
    return json({ id }, 201);
  } catch (e) {
    console.error("group create failed", (e as Error).message);
    return json({ error: "server", message: (e as { code?: string }).code === "42P01" ? "Adventure groups aren’t switched on yet. The GM needs to press Update the database first." : "We couldn’t create the group. Try again in a moment." }, 500);
  }
}
