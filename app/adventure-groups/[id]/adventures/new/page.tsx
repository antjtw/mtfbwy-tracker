import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { NewAdventureForm } from "@/components/groups/NewAdventureForm";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Start a new adventure" };

export default async function NewAdventurePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!accountsConfigured()) redirect("/adventure-groups");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/adventure-groups/${id}/adventures/new`)}`);
  const group = await groupStore().get(id, account.userId);
  if (!group) notFound();
  return (
    <main id="main">
      <div className="col groups-col">
        <PageHeading title="Start a new adventure" eyebrow={group.title}>
          <p className="lede">Name it and place it in the timeline. You will be its Games Master, and players bring their own Heroes.</p>
        </PageHeading>
        <NewAdventureForm groupId={group.id} />
        <p className="section"><Link className="standalone" href={`/adventure-groups/${group.id}`}>Back to {group.title}</Link></p>
      </div>
    </main>
  );
}
