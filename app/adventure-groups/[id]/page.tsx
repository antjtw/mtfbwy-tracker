import { notFound, redirect } from "next/navigation";
import { GroupView } from "@/components/groups/GroupView";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Group" };

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!accountsConfigured()) redirect("/adventure-groups");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/adventure-groups/${id}`)}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const group = await groupStore().get(id, account.userId);
  if (!group) notFound();
  return <GroupView group={group} userId={account.userId} />;
}
