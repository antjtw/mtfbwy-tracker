import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { NewGroupForm } from "@/components/groups/NewGroupForm";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Start a new group" };

export default async function NewGroupPage() {
  if (!accountsConfigured()) redirect("/adventure-groups");
  if (!(await getAccount())) redirect(`/log-in?next=${encodeURIComponent("/adventure-groups/new")}`);
  return (
    <main id="main">
      <div className="col">
        <PageHeading title="Start a new group" eyebrow="Groups">
          <p className="lede">Name your group, then invite your players. You can start adventures inside it once it exists.</p>
        </PageHeading>
        <NewGroupForm />
        <p className="section"><Link className="standalone" href="/adventure-groups">Back to groups</Link></p>
      </div>
    </main>
  );
}
