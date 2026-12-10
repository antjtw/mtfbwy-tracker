import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { HeroPicker } from "@/components/groups/HeroPicker";
import { InviteLink } from "@/components/groups/InviteLink";
import { MemberAction } from "@/components/groups/MemberActions";
import { accountsConfigured } from "@/lib/accounts/clients";
import { ownedHeroStore } from "@/lib/accounts/heroStore";
import { getAccount } from "@/lib/accounts/session";
import { formatYear } from "@/lib/groups/rules";
import { groupStore } from "@/lib/groups/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Adventure group" };

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!accountsConfigured()) redirect("/adventure-groups");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/adventure-groups/${id}`)}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const group = await groupStore().get(id, account.userId);
  if (!group) notFound();
  const isGm = group.role === "gm";
  const me = group.members.find((m) => m.userId === account.userId);
  const heroes = (await ownedHeroStore(account.userId).list().catch(() => [])).map((h) => ({ id: h.id, name: h.name, description: h.description ?? "" }));

  return (
    <main>
      <div className="col">
        <PageHeading title={group.title} eyebrow={`Adventure group · ${formatYear(group.year, group.era)}`}>
          <p className="lede">{formatYear(group.year, group.era)}</p>
        </PageHeading>
        {isGm && <p className="group-edit"><Link className="standalone" href={`/adventure-groups/${group.id}/edit`}>Edit group details</Link></p>}
        {group.blurb ? <p className="group-blurb">{group.blurb}</p> : isGm ? <p className="group-blurb muted">No description yet. <Link href={`/adventure-groups/${group.id}/edit`}>Add one</Link></p> : null}

        <section className="track" aria-labelledby="players-h">
          <h2 id="players-h" className="group-h">Players</h2>
          <ul className="list">
            {group.members.map((m) => (
              <li key={m.userId}>
                <span className="name static">{m.username}{m.role === "gm" ? " (Games Master)" : ""}</span>
                <span className="meta">{m.heroName ? `${m.heroName}${m.heroLine ? `, ${m.heroLine}` : ""}` : m.role === "gm" ? "Runs the game" : "No Hero yet"}</span>
                {isGm && m.role !== "gm" && <MemberAction kind="remove" groupId={group.id} userId={m.userId} who={m.username} />}
              </li>
            ))}
          </ul>
        </section>

        {isGm && (
          <section className="track" aria-labelledby="invite-h">
            <h2 id="invite-h" className="group-h">Invite players</h2>
            <p className="hint">Share this link. Players log in (or sign up), choose a Hero and they’re in.</p>
            <InviteLink groupId={group.id} code={group.inviteCode} canReset />
          </section>
        )}

        {!isGm && (
          <section className="track" aria-labelledby="hero-h">
            <h2 id="hero-h" className="group-h">Your Hero</h2>
            {heroes.length === 0 && (
              <p className="hint">You haven’t made a Hero yet. <Link href="/heroes/new">Create a Hero</Link>, then come back and bring them here.</p>
            )}
            <HeroPicker mode="change" heroes={heroes} groupId={group.id} current={me?.heroId ?? ""} />
          </section>
        )}

        <p className="section"><Link className="standalone" href="/adventure-groups">Back to adventure groups</Link></p>
        {!isGm && <p className="danger-zone"><MemberAction kind="leave" groupId={group.id} /></p>}
      </div>
    </main>
  );
}
