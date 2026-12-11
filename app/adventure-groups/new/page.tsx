import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { NewGroupForm } from "@/components/groups/NewGroupForm";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create an adventure group" };

export default async function NewGroupPage() {
  if (!accountsConfigured()) redirect("/adventure-groups");
  if (!(await getAccount())) redirect(`/log-in?next=${encodeURIComponent("/adventure-groups/new")}`);
  return (
    <main id="main">
      <div className="col">
        <PageHeading title="Create an adventure group" eyebrow="Adventure groups">
          <p className="lede">Name your adventure, set when it happens, then invite your players.</p>
        </PageHeading>
        <NewGroupForm />
        <p className="section"><Link className="standalone" href="/adventure-groups">Back to adventure groups</Link></p>
      </div>
    </main>
  );
}
