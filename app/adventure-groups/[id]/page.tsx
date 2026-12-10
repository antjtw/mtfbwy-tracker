import { notFound, redirect } from "next/navigation";
import { GroupView } from "@/components/groups/GroupView";
import { accountsConfigured } from "@/lib/accounts/clients";
import { ownedHeroStore } from "@/lib/accounts/heroStore";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Adventure group" };

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!accountsConfigured()) redirect("/adventure-groups");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/adventure-groups/${id}`)}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const group = await groupStore().get(id, account.userId);
  if (!group) notFound();
  const heroes = (await ownedHeroStore(account.userId).list().catch(() => [])).map((h) => ({ id: h.id, name: h.name, description: h.description ?? "" }));
  return <GroupView group={group} userId={account.userId} heroes={heroes} />;
}
