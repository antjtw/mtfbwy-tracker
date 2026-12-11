import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { HeroPicker } from "@/components/groups/HeroPicker";
import { accountsConfigured } from "@/lib/accounts/clients";
import { ownedHeroStore } from "@/lib/accounts/heroStore";
import { getAccount } from "@/lib/accounts/session";
import { formatYear, looksLikeInviteCode } from "@/lib/groups/rules";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Join an adventure group" };

/** Where an invite link lands: see the group, log in or sign up if needed, bring a Hero, join. */
export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase();
  const here = `/join/${code}`;
  const group = accountsConfigured() && looksLikeInviteCode(code) ? await groupStore().preview(code).catch(() => null) : null;

  if (!group) {
    return (
      <main id="main">
        <div className="col">
          <PageHeading title="Invite not found">
            <p className="lede">That invite link isn’t right, or the Games Master has replaced it. Ask for a new one.</p>
          </PageHeading>
          <p className="section"><Link className="standalone" href="/adventure-groups">Go to adventure groups</Link></p>
        </div>
      </main>
    );
  }

  const account = await getAccount();
  if (account) {
    const detail = await groupStore().get(group.id, account.userId);
    if (detail) redirect(`/adventure-groups/${group.id}`);
  }
  const heroes = account ? (await ownedHeroStore(account.userId).list().catch(() => [])).map((h) => ({ id: h.id, name: h.name, description: h.description ?? "" })) : [];

  return (
    <main id="main">
      <div className="col">
        <PageHeading title={group.title} eyebrow={`You’re invited · ${formatYear(group.year, group.era)}`}>
          <p className="lede">{formatYear(group.year, group.era)}</p>
        </PageHeading>
        {group.blurb && <p className="group-blurb">{group.blurb}</p>}

        {!account ? (
          <>
            <p className="hint">Log in or sign up to join this adventure group. You’ll come straight back here.</p>
            <div className="cta-row">
              <Link className="btn" href={`/sign-up?next=${encodeURIComponent(here)}`}>Sign up</Link>
              <Link className="btn quiet" href={`/log-in?next=${encodeURIComponent(here)}`}>Log in</Link>
            </div>
          </>
        ) : (
          <>
            {heroes.length === 0 && (
              <p className="hint">You haven’t made a Hero yet. You can join now and add one later, or <Link href="/heroes/new">create a Hero first</Link> and then come back to this link.</p>
            )}
            <HeroPicker mode="join" heroes={heroes} code={code} />
          </>
        )}
      </div>
    </main>
  );
}
