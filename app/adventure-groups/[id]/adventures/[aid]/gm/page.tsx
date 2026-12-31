import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { GmDashboard } from "@/components/groups/GmDashboard";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { dashboardHeroes, isAdventureGm } from "@/lib/groups/gmOverview";
import { groupStore } from "@/lib/groups/store";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "GM dashboard" };

/** The Games Master's one-page view of an adventure: Heroes' vitals on the left, the feed on the right. */
export default async function GmDashboardPage({ params }: { params: Promise<{ id: string; aid: string }> }) {
  const { id, aid } = await params;
  if (!accountsConfigured()) redirect("/adventure-groups");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/adventure-groups/${id}/adventures/${aid}/gm`)}`);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(aid)) notFound();
  const group = await groupStore().get(id, account.userId);
  const adventure = group?.adventures.find((a) => a.id === aid);
  if (!group || !adventure || !(await isAdventureGm(aid, account.userId))) notFound();
  const [heroes, despair] = await Promise.all([dashboardHeroes(aid).catch(() => []), getStore().despair().catch(() => ({}) as Record<string, number>)]);
  return (
    <main id="main">
      <div className="col wide group-page">
        <GmDashboard adventureId={aid} title={adventure.title} initial={heroes} despair={despair} />
        <p className="section"><Link className="standalone" href={`/adventure-groups/${id}/adventures/${aid}`}>Back to {adventure.title}</Link></p>
      </div>
    </main>
  );
}
