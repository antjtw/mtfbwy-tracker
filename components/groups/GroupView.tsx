import Link from "next/link";
import { HeroPicker } from "@/components/groups/HeroPicker";
import { InviteLink } from "@/components/groups/InviteLink";
import { MemberAction } from "@/components/groups/MemberActions";
import { formatYear } from "@/lib/groups/rules";
import type { Adventure, Avatar, GroupDetail, GroupHero } from "@/lib/groups/store";

export interface HeroChoice {
  id: string;
  name: string;
  description: string;
}

/**
 * A group: its title across the top (the year is a small tag), the Heroes taking part in two lists, active and inactive, and a way
 * into the game on the right. Only names are listed: species, origin, path and career stay private. Each Hero's name opens its sheet
 * (the Games Master can always read it, other players when its owner allows it); "Edit" is for its owner and the Games Master.
 */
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

function AdventureRow({ a }: { a: Adventure }) {
  return (
    <li className="adv-row">
      <div className="adv-main">
        <span className="adv-title">{a.title}</span>
        <span className="meta">
          {formatYear(a.year, a.era)}
          {a.viewerRole ? ` · ${a.viewerRole === "gm" ? "Games Master" : "Player"}` : ""}
          {` · ${a.heroCount} ${a.heroCount === 1 ? "player" : "players"}`}
        </span>
      </div>
      <AvatarStrip people={a.heroes} />
      {a.active && a.vttUrl ? <a className="link-action" href={a.vttUrl} target="_blank" rel="noopener noreferrer">Launch<span className="sr-only"> {a.title} (opens in a new tab)</span></a> : null}
    </li>
  );
}

export function GroupView({ group, userId, heroes }: { group: GroupDetail; userId: string; heroes: HeroChoice[] }) {
  const isGm = group.role === "gm";
  const edit = `/adventure-groups/${group.id}/edit`;
  const active = group.heroes.filter((h) => h.active);
  const inactive = group.heroes.filter((h) => !h.active);
  const currentAdv = group.adventures.filter((a) => a.active);
  const pastAdv = group.adventures.filter((a) => !a.active);
  const taken = new Set(group.heroes.map((h) => h.heroId));
  const spare = heroes.filter((h) => !taken.has(h.id));
  const gmName = group.members.find((m) => m.role === "gm")?.username;
  const waiting = group.members.filter((m) => m.role !== "gm" && !group.heroes.some((h) => h.ownerId === m.userId));

  const row = (h: GroupHero) => {
    const mine = h.ownerId === userId;
    return (
      <li key={h.heroId}>
        {/* No Hero has a picture yet, so the avatar shows the first letter of the name until one is supplied */}
        <span className="group-avatar" aria-hidden="true">{h.portrait ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={h.portrait} alt="" width={48} height={56} /> : <span>{h.name.trim().charAt(0).toUpperCase()}</span>}</span>
        <div className="group-who">
          <Link className="group-hero-link" href={`/c/${h.heroId}`}>{h.name}</Link>
          <span className="group-player">{h.username}{mine ? <span> · You</span> : null}</span>
        </div>
        {(mine || isGm) && (
          <Link className="group-edit-link" href={`/adventure-groups/${group.id}/heroes/${encodeURIComponent(h.heroId)}`} aria-label={`Edit ${h.name}`}>Edit</Link>
        )}
      </li>
    );
  };

  return (
    <main>
      <div className="col wide group-page">
        <header className="group-head">
          <div className="group-eyebrow">
            <p className="eyebrow" aria-hidden="true">Adventure group</p>
            <span className="group-tag"><span className="sr-only">Year: </span>{formatYear(group.year, group.era)}</span>
          </div>
          <h1>{group.title}</h1>
          {group.blurb ? <p className="group-blurb">{group.blurb}</p> : isGm ? <p className="group-blurb muted">No description yet. <Link href={edit}>Add one</Link></p> : null}
          {isGm && <p className="group-edit"><Link className="standalone" href={edit}>Edit group details</Link></p>}
        </header>

        <section aria-labelledby="adv-h" className="group-adventures">
          <div className="group-adv-head">
            <h2 id="adv-h" className="group-h">Current adventures</h2>
            {isGm && <Link className="btn" href={`/adventure-groups/${group.id}/adventures/new`}>Start a new adventure</Link>}
          </div>
          {currentAdv.length > 0 ? <ul className="adv-list">{currentAdv.map((a) => <AdventureRow key={a.id} a={a} />)}</ul> : <p className="hint">{isGm ? "No adventures are running. Start a new one." : "No adventures are running."}</p>}
          {pastAdv.length > 0 && (
            <div className="group-inactive">
              <h2 className="group-h">Past adventures</h2>
              <ul className="adv-list">{pastAdv.map((a) => <AdventureRow key={a.id} a={a} />)}</ul>
            </div>
          )}
        </section>

        <div className="group-layout">
          <section aria-labelledby="active-h" className="group-roster-area">
            <h2 id="active-h" className="group-h">Active heroes</h2>
            {active.length > 0 ? <ul className="group-heroes">{active.map(row)}</ul> : <p className="hint">{isGm ? "No Heroes are active yet. Players bring theirs from the invite link." : "No Heroes are active yet."}</p>}

            {inactive.length > 0 && (
              <div className="group-inactive">
                <h2 id="inactive-h" className="group-h">Inactive heroes</h2>
                <ul className="group-heroes" aria-labelledby="inactive-h">{inactive.map(row)}</ul>
              </div>
            )}

            {isGm && waiting.length > 0 && (
              <div className="group-inactive">
                <h2 className="group-h">Waiting for a Hero</h2>
                <ul className="group-heroes">
                  {waiting.map((m) => (
                    <li key={m.userId}>
                      <div className="group-who"><span className="group-player-name">{m.username}</span><span className="group-player">No Hero yet</span></div>
                      <MemberAction kind="remove" groupId={group.id} userId={m.userId} who={m.username} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {isGm && (
            <section aria-labelledby="invite-h" className="group-block group-extra group-invite">
              <h2 id="invite-h" className="group-h">Invite players</h2>
              <p className="hint">Share this link. Players log in (or sign up), choose a Hero and they’re in.</p>
              <InviteLink groupId={group.id} code={group.inviteCode} canReset />
            </section>
          )}

          {!isGm && (
            <section aria-labelledby="hero-h" className="group-block group-extra group-invite">
              <h2 id="hero-h" className="group-h">Bring a Hero</h2>
              {heroes.length === 0 && <p className="hint">You haven’t made a Hero yet. <Link href="/heroes/new">Create a Hero</Link>, then come back and bring them here.</p>}
              {heroes.length > 0 && spare.length === 0 && <p className="hint">All your Heroes are already in this group.</p>}
              {spare.length > 0 && <HeroPicker mode="change" heroes={spare} groupId={group.id} current="" />}
            </section>
          )}

          <aside className="group-side" aria-label="Play">
            {gmName && <p className="group-gm"><span className="group-gm-label">Games Master</span><strong>{gmName}{userId === group.members.find((m) => m.role === "gm")?.userId ? <span className="muted"> · You</span> : null}</strong></p>}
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

        <section aria-labelledby="members-h" className="group-block">
          <h2 id="members-h" className="group-h">Members</h2>
          <ul className="adv-list">
            {group.members.map((m) => (
              <li key={m.userId} className="adv-row">
                <div className="adv-main">
                  <span className="adv-title">{m.username}{m.userId === userId ? " (you)" : ""}</span>
                  <span className="meta">{m.owner ? "Owner · " : ""}{m.role === "gm" ? "Games Master" : m.adventureCount === 0 ? "Spectator" : `Player · ${m.adventureCount} ${m.adventureCount === 1 ? "adventure" : "adventures"}`}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <p className="section"><Link className="standalone" href="/adventure-groups">Back to adventure groups</Link></p>
        <p className="danger-zone">
          {!isGm && <MemberAction kind="leave" groupId={group.id} />}
          {isGm && <MemberAction kind="disband" groupId={group.id} />}
        </p>
      </div>
    </main>
  );
}
