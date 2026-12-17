import Link from "next/link";
import { InviteLink } from "@/components/groups/InviteLink";
import { MemberAction } from "@/components/groups/MemberActions";
import { formatYear } from "@/lib/groups/rules";
import type { Adventure, Avatar, GroupDetail } from "@/lib/groups/store";

export interface HeroChoice {
  id: string;
  name: string;
  description: string;
}

/** Overlapping round avatars. A picture when there is one, otherwise the first letter of the name. */
export function AvatarStrip({ people, max = 6 }: { people: Avatar[]; max?: number }) {
  if (!people.length) return null;
  const shown = people.slice(0, max);
  const more = people.length - shown.length;
  return (
    <span className="avatar-strip">
      {shown.map((p, i) => (
        <span key={i} className="group-avatar mini" title={p.name}>
          {p.portrait ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.portrait} alt="" /> : <span aria-hidden="true">{p.name.trim().charAt(0).toUpperCase()}</span>}
          <span className="sr-only">{p.name}</span>
        </span>
      ))}
      {more > 0 && <span className="avatar-more">+{more}</span>}
    </span>
  );
}

function AdventureRow({ a, groupId }: { a: Adventure; groupId: string }) {
  return (
    <li className="adv-row">
      <Link className="adv-title" href={`/adventure-groups/${groupId}/adventures/${a.id}`}>{a.title}</Link>
      {a.blurb ? <p className="adv-blurb">{a.blurb}</p> : null}
      <p className="adv-meta">
        {formatYear(a.year, a.era)}
        {a.viewerRole ? ` · ${a.viewerRole === "gm" ? "Games Master" : "Player"}` : ""}
        {` · ${a.heroCount} ${a.heroCount === 1 ? "player" : "players"}`}
      </p>
      <AvatarStrip people={a.heroes} />
    </li>
  );
}

/**
 * A group, as in the Figma "Groups / Group" screen: its title and description, then Current adventures (with Start a new adventure for the
 * Games Master) and Past adventures on the left; Members, Invite, Leave and Disband on the right. Each adventure opens its own page,
 * which holds the Heroes.
 */
export function GroupView({ group, userId }: { group: GroupDetail; userId: string }) {
  const isGm = group.role === "gm";
  const edit = `/adventure-groups/${group.id}/edit`;
  const current = group.adventures.filter((a) => a.active);
  const past = group.adventures.filter((a) => !a.active);

  return (
    <main>
      <div className="col wide group-page">
        <header className="group-head">
          <p className="eyebrow" aria-hidden="true">{group.title}</p>
          <h1>{group.title}</h1>
          {group.blurb ? <p className="group-blurb">{group.blurb}</p> : null}
        </header>

        <div className="group-layout">
          <div className="group-roster-area">
            <section aria-label="Current adventures">
              {current.length > 0 ? <ul className="adv-list">{current.map((a) => <AdventureRow key={a.id} a={a} groupId={group.id} />)}</ul> : <p className="hint">{isGm ? "No adventures are running. Start a new one." : "No adventures are running."}</p>}
              {isGm && <p className="group-start"><Link className="btn" href={`/adventure-groups/${group.id}/adventures/new`}>Start a new adventure</Link></p>}
            </section>

            {past.length > 0 && (
              <section aria-labelledby="past-h" className="group-past">
                <h2 id="past-h" className="group-h">Past adventures</h2>
                <p className="group-lede">Stories that have concluded, for now.</p>
                <ul className="adv-list">{past.map((a) => <AdventureRow key={a.id} a={a} groupId={group.id} />)}</ul>
              </section>
            )}
          </div>

          <aside className="group-side" aria-label="About this group">
            <section aria-labelledby="members-h" className="group-block">
              <h2 id="members-h" className="group-h">Members</h2>
              <ul className="member-list">
                {group.members.map((m) => (
                  <li key={m.userId}>
                    <span className="group-avatar mini" aria-hidden="true">{m.avatar ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={m.avatar} alt="" /> : <span>{m.username.trim().charAt(0).toUpperCase()}</span>}</span>
                    <span className="member-who">
                      <span className="member-name">{m.username}{m.userId === userId ? " (you)" : ""}</span>
                      <span className="member-meta">
                        {m.role === "gm" || m.adventureCount === null
                          ? `${m.owner ? "Owner · " : ""}${group.adventures.length} ${group.adventures.length === 1 ? "adventure" : "adventures"}`
                          : m.adventureCount === 0 ? "Spectator" : `${m.adventureCount} ${m.adventureCount === 1 ? "adventure" : "adventures"}`}
                      </span>
                    </span>
                    {isGm && m.role !== "gm" && <MemberAction kind="remove" groupId={group.id} userId={m.userId} who={m.username} />}
                  </li>
                ))}
              </ul>
            </section>

            {isGm && (
              <section aria-labelledby="invite-h" className="group-block">
                <h2 id="invite-h" className="group-h">Invite members</h2>
                <p className="group-note">Share this link. Players log in or sign up to join.</p>
                <InviteLink groupId={group.id} code={group.inviteCode} canReset />
              </section>
            )}

            {isGm && (
              <section aria-labelledby="edit-h" className="group-block">
                <h2 id="edit-h" className="group-h">Edit group</h2>
                <p className="group-note">Change this group’s title and description.</p>
                <Link className="standalone" href={edit}>Edit group</Link>
              </section>
            )}

            {!isGm && (
              <section aria-labelledby="leave-h" className="group-block">
                <h2 id="leave-h" className="group-h">Leave group</h2>
                <p className="group-note">Sometimes we need to retire from our adventures. Your Heroes will be removed from each adventure.</p>
                <MemberAction kind="leave" groupId={group.id} />
              </section>
            )}

            {isGm && (
              <section aria-labelledby="disband-h" className="group-block">
                <h2 id="disband-h" className="group-h">Disband group</h2>
                <p className="group-note">Players and Heroes will be ejected, and the galaxy will continue to spiral into despair.</p>
                <MemberAction kind="disband" groupId={group.id} />
              </section>
            )}
          </aside>
        </div>

        <p className="section"><Link className="standalone" href="/adventure-groups">Back to groups</Link></p>
      </div>
    </main>
  );
}
