import Link from "next/link";
import { HeroPicker } from "@/components/groups/HeroPicker";
import { InviteLink } from "@/components/groups/InviteLink";
import { MemberAction } from "@/components/groups/MemberActions";
import { formatYear } from "@/lib/groups/rules";
import type { GroupDetail } from "@/lib/groups/store";

export interface HeroChoice {
  id: string;
  name: string;
  description: string;
}

/** A group: its title and year across the top, the players and their Heroes on the left, and a way into the game on the right */
export function GroupView({ group, userId, heroes }: { group: GroupDetail; userId: string; heroes: HeroChoice[] }) {
  const isGm = group.role === "gm";
  const me = group.members.find((m) => m.userId === userId);
  const edit = `/adventure-groups/${group.id}/edit`;

  return (
    <main>
      <div className="col wide group-page">
        <header className="group-head">
          <p className="eyebrow" aria-hidden="true">Adventure group</p>
          <h1>
            {group.title}
            <span className="group-year"><span aria-hidden="true"> | </span><span className="sr-only">, </span>{formatYear(group.year, group.era)}</span>
          </h1>
          {group.blurb ? <p className="group-blurb">{group.blurb}</p> : isGm ? <p className="group-blurb muted">No description yet. <Link href={edit}>Add one</Link></p> : null}
          {isGm && <p className="group-edit"><Link className="standalone" href={edit}>Edit group details</Link></p>}
        </header>

        <div className="group-layout">
            <section aria-labelledby="players-h" className="group-roster-area">
              <h2 id="players-h" className="group-h">Group</h2>
              <ul className="group-roster">
                {group.members.map((m) => {
                  const mine = m.userId === userId;
                  const hero = m.heroName ? `${m.heroName}${m.heroLine ? `, ${m.heroLine}` : ""}` : m.role === "gm" ? "Runs the game" : "No Hero yet";
                  const open = mine && m.heroId ? `/c/${m.heroId}` : null;
                  return (
                    <li key={m.userId}>
                      <div className="group-person">
                        <span className="group-user">{m.username}{m.role === "gm" ? <span className="muted"> · Games Master</span> : null}{mine ? <span className="muted"> · You</span> : null}</span>
                        <span className="group-hero">{hero}</span>
                      </div>
                      {isGm && m.role !== "gm" && <MemberAction kind="remove" groupId={group.id} userId={m.userId} who={m.username} />}
                      {open && (
                        <Link href={open} className="group-open" aria-label={`Open ${m.heroName}`}>
                          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4l6 6-6 6" /></svg>
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            {isGm && (
              <section aria-labelledby="invite-h" className="group-block group-extra">
                <h2 id="invite-h" className="group-h">Invite players</h2>
                <p className="hint">Share this link. Players log in (or sign up), choose a Hero and they’re in.</p>
                <InviteLink groupId={group.id} code={group.inviteCode} canReset />
              </section>
            )}

            {!isGm && (
              <section aria-labelledby="hero-h" className="group-block group-extra">
                <h2 id="hero-h" className="group-h">Your Hero</h2>
                {heroes.length === 0 && <p className="hint">You haven’t made a Hero yet. <Link href="/heroes/new">Create a Hero</Link>, then come back and bring them here.</p>}
                <HeroPicker mode="change" heroes={heroes} groupId={group.id} current={me?.heroId ?? ""} />
              </section>
            )}

          <aside className="group-side" aria-label="Play">
            {group.vttUrl ? (
              <a className="group-launch" href={group.vttUrl} target="_blank" rel="noopener noreferrer">
                <span>Launch game</span>
                <span className="group-launch-sub">VTT <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 13 13 7M8 7h5v5" /></svg></span>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : isGm ? (
              <Link className="group-launch empty" href={edit}>
                <span>Add a game link</span>
                <span className="group-launch-sub">Your players get a Launch game button</span>
              </Link>
            ) : null}
          </aside>
        </div>

        <p className="section"><Link className="standalone" href="/adventure-groups">Back to adventure groups</Link></p>
        {!isGm && <p className="danger-zone"><MemberAction kind="leave" groupId={group.id} /></p>}
      </div>
    </main>
  );
}
