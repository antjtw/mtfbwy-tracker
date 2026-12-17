import { notFound, redirect } from "next/navigation";
import { AdventureView } from "@/components/groups/AdventureView";
import { accountsConfigured } from "@/lib/accounts/clients";
import { ownedHeroStore } from "@/lib/accounts/heroStore";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Adventure" };

export default async function AdventurePage({ params }: { params: Promise<{ id: string; aid: string }> }) {
  const { id, aid } = await params;
  if (!accountsConfigured()) redirect("/adventure-groups");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/adventure-groups/${id}/adventures/${aid}`)}`);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(aid)) notFound();
  const group = await groupStore().get(id, account.userId);
  const adventure = group?.adventures.find((a) => a.id === aid);
  if (!group || !adventure) notFound();
  const heroes = (await ownedHeroStore(account.userId).list().catch(() => [])).map((h) => ({ id: h.id, name: h.name, description: h.description ?? "" }));
  // The old despair pools are keyed by adventure name; until Despair moves onto the adventure, show the pool that matches its title
  const despair = await getStore().despair().then((d) => {
    const title = adventure.title.toLowerCase();
    const key = Object.keys(d).filter((k) => k.toLowerCase() !== "other" && title.includes(k.toLowerCase())).sort((a, b) => b.length - a.length)[0];
    return key !== undefined ? d[key] : null;
  }).catch(() => null);
  return <AdventureView group={group} adventure={adventure} userId={account.userId} heroes={heroes} despair={despair} />;
}
