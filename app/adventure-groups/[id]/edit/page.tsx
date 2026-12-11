import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { NewGroupForm } from "@/components/groups/NewGroupForm";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit adventure group" };

/** The Games Master changes a group's title, year or description */
export default async function EditGroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!accountsConfigured()) redirect("/adventure-groups");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/adventure-groups/${id}/edit`)}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const group = await groupStore().get(id, account.userId);
  if (!group) notFound();
  if (group.role !== "gm") redirect(`/adventure-groups/${id}`);
  return (
    <main id="main">
      <div className="col">
        <PageHeading title="Edit adventure group" eyebrow={group.title}>
          <p className="lede">Change the title, year, description or tabletop link. Your invite link stays the same.</p>
        </PageHeading>
        <NewGroupForm group={{ id: group.id, title: group.title, year: group.year, era: group.era, blurb: group.blurb, vttUrl: group.vttUrl }} />
        <p className="section"><Link className="standalone" href={`/adventure-groups/${group.id}`}>Back to the group</Link></p>
      </div>
    </main>
  );
}
