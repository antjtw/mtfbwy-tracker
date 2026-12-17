import Link from "next/link";
import { PageHeading } from "@/components/PageHeading";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { AvatarStrip } from "@/components/groups/GroupView";
import { groupStore, type GroupSummary } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Adventure groups" };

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
      <div className="col">
        <PageHeading title="Adventure groups">
          <p className="lede">{account ? (groups.length ? "Your groups, and the adventures they’re playing." : "No groups yet. Start one and invite your players.") : "Gather your table, share an invite link and bring your Heroes together."}</p>
        </PageHeading>

        {!account && (
          <div className="cta-row">
            <Link className="btn" href="/sign-up?next=/adventure-groups">Sign up</Link>
            <Link className="btn quiet" href="/log-in?next=/adventure-groups">Log in</Link>
          </div>
        )}

        {setupNeeded && <p className="sub" role="alert">Adventure groups aren’t switched on yet. The GM needs to press Update the database on the set-up page first.</p>}

        {account && groups.length > 0 && (
          <ul className="list">
            {groups.map((g) => (
              <li key={g.id}>
                <Link href={`/adventure-groups/${g.id}`} className="name">{g.title}</Link>
                <span className="meta">{g.adventures} {g.adventures === 1 ? "adventure" : "adventures"} · {g.role === "gm" ? "Games Master" : g.role === "spectator" ? "Spectator" : "Player"}</span>
                <AvatarStrip people={g.players} />
              </li>
            ))}
          </ul>
        )}

        {account && !setupNeeded && (
          <div className="actions-only">
            <Link className="btn" href="/adventure-groups/new">Create a group</Link>
          </div>
        )}
      </div>
    </main>
  );
}
