import Link from "next/link";
import { AdventureDespair } from "@/components/groups/AdventureDespair";
import { HeroPicker } from "@/components/groups/HeroPicker";
import { formatYear } from "@/lib/groups/rules";
import type { Adventure, GroupDetail, GroupHero } from "@/lib/groups/store";

export interface HeroChoice {
  id: string;
  name: string;
  description: string;
}

/**
 * One adventure, as in the Figma "Groups / adventure" screens: title and description, its Heroes (active, then inactive), and on the right
 * the GM Despair pool and the Games Master. Only names are listed: species, origin, path and career stay private. A Hero's name opens its
 * sheet; Edit is for its owner and the Games Master.
 */
export function AdventureView({ group, adventure, userId, heroes, despair }: { group: GroupDetail; adventure: Adventure; userId: string; heroes: HeroChoice[]; despair: Record<string, number> }) {
  const isGm = adventure.viewerRole === "gm";
  const isOwner = group.role === "gm";
  const inIt = (h: GroupHero) => adventure.heroIds.includes(h.heroId);
  const resting = new Set(adventure.inactiveHeroIds);
  const active = group.heroes.filter((h) => inIt(h) && !resting.has(h.heroId));
  const inactive = group.heroes.filter((h) => inIt(h) && resting.has(h.heroId));
  const spare = heroes.filter((h) => !adventure.heroIds.includes(h.id));
  const canJoin = !isGm;

  const row = (h: GroupHero) => {
    const mine = h.ownerId === userId;
    return (
      <li key={h.heroId}>
        <span className="group-avatar" aria-hidden="true">{h.portrait ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={h.portrait} alt="" width={48} height={56} /> : <span>{h.name.trim().charAt(0).toUpperCase()}</span>}</span>
        <div className="group-who">
          <Link className="group-hero-link" href={`/c/${h.heroId}`}>{h.name}</Link>
          <span className="group-player">{mine ? "You" : h.username}</span>
        </div>
        {(mine || isGm) && (
          <Link className="group-edit-link" href={`/adventure-groups/${group.id}/heroes/${encodeURIComponent(h.heroId)}?adventure=${adventure.id}`} aria-label={`Edit ${h.name}`}>Edit</Link>
        )}
      </li>
    );
  };

  return (
    <main>
      <div className="col wide group-page">
        <div className="group-layout">
          <header className="group-head">
            <p className="eyebrow" aria-hidden="true">{group.title} · {formatYear(adventure.year, adventure.era)}</p>
            <h1>{adventure.title}</h1>
            {adventure.blurb ? <p className="group-blurb">{adventure.blurb}</p> : null}
          </header>
          <div className="group-roster-area">
            <section aria-label="Heroes">
              {active.length > 0 ? <ul className="group-heroes">{active.map(row)}</ul> : <p className="hint">No Heroes are active yet.</p>}
            </section>

            {inactive.length > 0 && (
              <section aria-labelledby="inactive-h" className="group-inactive">
                <h2 id="inactive-h" className="group-h">Inactive heroes</h2>
                <p className="group-lede">Heroes who are elsewhere in the galaxy or one with the Force.</p>
                <ul className="group-heroes">{inactive.map(row)}</ul>
              </section>
            )}

            {canJoin && (
              <section aria-labelledby="add-h" className="group-add">
                <h2 id="add-h" className="sr-only">Add another hero</h2>
                <details className="add-hero">
                  <summary className="btn quiet">Add another hero</summary>
                  <div className="add-hero-body">
                    {heroes.length === 0 ? <p className="hint">You haven’t made a Hero yet. <Link href="/heroes/new">Create a Hero</Link>, then come back and bring them here.</p> : spare.length === 0 ? <p className="hint">All your Heroes are already in this adventure.</p> : <HeroPicker mode="change" heroes={spare} groupId={group.id} adventureId={adventure.id} current="" />}
                  </div>
                </details>
              </section>
            )}
          </div>

          <aside className="group-side" aria-label="Play">
            <AdventureDespair initial={despair} adventureId={adventure.id} title={adventure.title} />
            <p className="group-gm">
              <span className="group-avatar mini" aria-hidden="true">{adventure.gmAvatar ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={adventure.gmAvatar} alt="" /> : <span>{adventure.gmName.trim().charAt(0).toUpperCase()}</span>}</span>
              <span className="member-who"><span className="member-name">{adventure.gmName}</span><span className="member-meta">Games Master</span></span>
            </p>
            <a className="group-launch" href={`/adventure-groups/${group.id}/adventures/${adventure.id}/play`} target="_blank" rel="noopener noreferrer">
              <span>Launch game</span>
              <span className="group-launch-sub">VTT <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 13 13 7M8 7h5v5" /></svg></span>
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            {isGm && (
              <a className="group-launch" href={`/adventure-groups/${group.id}/adventures/${adventure.id}/dashboard`} target="_blank" rel="noopener noreferrer">
                <span>Games Master dashboard</span>
                <span className="group-launch-sub">Run the game <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 13 13 7M8 7h5v5" /></svg></span>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
            {isOwner && (
              <section aria-labelledby="edit-h" className="group-block">
                <h2 id="edit-h" className="group-h">Edit group</h2>
                <p className="group-note">Manage this group’s details, permissions and settings.</p>
                <Link className="standalone" href={`/adventure-groups/${group.id}/edit`}>Edit group</Link>
              </section>
            )}
          </aside>
        </div>

        <p className="section"><Link className="standalone" href={`/adventure-groups/${group.id}`}>Back to {group.title}</Link></p>
      </div>
    </main>
  );
}
