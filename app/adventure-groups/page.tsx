import Link from "next/link";
import { PageHeading } from "@/components/PageHeading";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { AvatarStrip } from "@/components/groups/GroupView";
import { groupStore, type GroupSummary } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Groups" };

export default async function AdventureGroupsPage() {
  const account = accountsConfigured() ? await getAccount() : null;
  let groups: GroupSummary[] = [];
  let setupNeeded = false;
  if (account) {
    try {
      groups = await groupStore().listFor(account.userId);
    } catch (e) {
      setupNeeded = (e as { code?: string }).code === "42P01";
      console.error("group list failed", (e as Error).message);
      if (!setupNeeded) throw e;
    }
  }
  return (
    <main id="main">
      <div className="col groups-col">
        <PageHeading title="Groups" eyebrow="Groups">
          <p className="lede">Every adventure starts with a few brave fools. Gather yours.</p>
        </PageHeading>

        {!account && (
          <div className="cta-row">
            <Link className="btn" href="/sign-up?next=/adventure-groups">Sign up</Link>
            <Link className="btn quiet" href="/log-in?next=/adventure-groups">Log in</Link>
          </div>
        )}

        {setupNeeded && <p className="sub" role="alert">Groups aren’t switched on yet. The GM needs to press Update the database on the set-up page first.</p>}

        {account && !setupNeeded && groups.length === 0 && (
          <div className="empty-card">
            <h2 className="group-h">Your next adventure awaits</h2>
            <p>Start a new group, invite your friends and explore the galaxy far, far away…</p>
          </div>
        )}

        {account && groups.length > 0 && (
          <ul className="group-rows">
            {groups.map((g) => (
              <li key={g.id}>
                <Link href={`/adventure-groups/${g.id}`} className="story-title">{g.title}</Link>
                {g.blurb ? <p className="story-blurb">{g.blurb}</p> : null}
                <AvatarStrip people={g.players} />
              </li>
            ))}
          </ul>
        )}

        {account && !setupNeeded && (
          <div className="actions-only">
            <Link className="btn" href="/adventure-groups/new">Start a new group</Link>
          </div>
        )}
      </div>
    </main>
  );
}
