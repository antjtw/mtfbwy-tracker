import { notFound, redirect } from "next/navigation";
import { HeroEditForm } from "@/components/groups/HeroEditForm";
import { PageHeading } from "@/components/PageHeading";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { formatYear } from "@/lib/groups/rules";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hero in this adventure" };

export default async function GroupHeroPage({ params, searchParams }: { params: Promise<{ id: string; heroId: string }>; searchParams: Promise<{ adventure?: string }> }) {
  const { id, heroId } = await params;
  const { adventure: adventureId } = await searchParams;
  if (!accountsConfigured()) redirect("/adventure-groups");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/adventure-groups/${id}/heroes/${heroId}`)}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const group = await groupStore().get(id, account.userId);
  const hero = group?.heroes.find((h) => h.heroId === heroId);
  if (!group || !hero) notFound();
  const adventure = group.adventures.find((a) => a.id === adventureId && a.heroIds.includes(heroId));
  const owner = hero.ownerId === account.userId;
  if (!owner && group.role !== "gm" && adventure?.gmId !== account.userId) notFound();
  return (
    <main>
      <div className="col">
        <PageHeading title={hero.name} eyebrow={adventure ? `${group.title} · ${formatYear(adventure.year, adventure.era)}` : group.title}>
          <p className="lede">{owner ? `How ${hero.name} takes part in ${adventure ? adventure.title : "this group"}.` : `${hero.username}’s Hero. You can always read the sheet; only they can change it.`}</p>
        </PageHeading>
        <HeroEditForm groupId={group.id} groupTitle={group.title} heroId={hero.heroId} heroName={hero.name} owner={owner} adventureId={adventure?.id} active={adventure ? !adventure.inactiveHeroIds.includes(heroId) : hero.active} visible={hero.visibility === "group"} ownerName={hero.username} />
      </div>
    </main>
  );
}
