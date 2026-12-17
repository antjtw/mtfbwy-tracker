import { json, notConfigured, readBody } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";
import { adventureProblems, cleanAdventure } from "@/lib/groups/rules";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";

/** The Games Master starts an adventure in the group: { title, year, era, blurb, active } */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return json({ error: "unauthorised" }, 401);
  const { id } = await params;
  const body = await readBody(req);
  const fields = adventureProblems(body);
  if (Object.keys(fields).length) return json({ error: "validation", fields }, 400);
  try {
    const made = await groupStore().createAdventure(id, account.userId, cleanAdventure(body));
    return made ? json({ id: made }, 201) : json({ error: "forbidden", message: "Only the Games Master can start an adventure." }, 403);
  } catch (e) {
    console.error("adventure create failed", (e as Error).message);
    return json({ error: "server", message: "We couldn’t start the adventure. Try again in a moment." }, 500);
  }
}
