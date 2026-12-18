import { notFound, redirect } from "next/navigation";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

const UUID = /^[0-9a-f-]{36}$/i;

/** The signed-in member's view of one adventure, for the game screens. Sends non-members to a 404 and signed-out people to log in. */
export async function loadAdventure(id: string, aid: string, nextPath: string) {
  if (!accountsConfigured()) redirect("/adventure-groups");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(nextPath)}`);
  if (!UUID.test(id) || !UUID.test(aid)) notFound();
  const group = await groupStore().get(id, account.userId);
  const adventure = group?.adventures.find((a) => a.id === aid);
  if (!group || !adventure) notFound();
  return { group, adventure, userId: account.userId };
}
