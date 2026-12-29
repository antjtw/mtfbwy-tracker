import Link from "next/link";
import { SceneStage } from "@/components/vtt/SceneStage";
import { RollFeed } from "@/components/vtt/RollFeed";
import { GmDashboard } from "@/components/vtt/GmDashboard";
import { PlayTabs } from "@/components/vtt/PlayTabs";
import { CharacterSheet } from "@/components/sheet/CharacterSheet";
import { accessFor } from "@/lib/accounts/heroAccess";
import { loadAdventure } from "@/lib/groups/loadAdventure";
import { buildSheet } from "@/lib/hero/sheet";
import { ruleConditions } from "@/lib/rules/conditions";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Game" };

export default async function PlayPage({ params, searchParams }: { params: Promise<{ id: string; aid: string }>; searchParams: Promise<{ view?: string }> }) {
  const { id, aid } = await params;
  const { view } = await searchParams;
  const { adventure, group, userId } = await loadAdventure(id, aid, `/adventure-groups/${id}/adventures/${aid}/play`);
  // The viewer's own Hero in this adventure (the first active one). A Games Master with no Hero here has no sheet tab content.
  const resting = new Set(adventure.inactiveHeroIds);
  const mine = group.heroes.find((h) => h.ownerId === userId && adventure.heroIds.includes(h.heroId) && !resting.has(h.heroId));
  let sheet: React.ReactNode = (
    <div className="col dash">
      <p className="lede">{adventure.viewerRole === "gm" ? "The Games Master does not have a Hero sheet in this adventure." : "You do not have an active Hero in this adventure."}</p>
      <p><Link className="link-action" href={`/adventure-groups/${id}/adventures/${aid}`}>Back to the adventure</Link></p>
    </div>
  );
  if (mine) {
    const access = await accessFor(mine.heroId);
    if (access) {
      const store = access.store;
      const [ch, despair, hero, cards, pool] = await Promise.all([store.character(mine.heroId), getStore().despair(), store.hero(mine.heroId), store.cards(), Promise.resolve({ adventureId: aid, title: adventure.title })]);
      if (ch && hero) {
        sheet = (
          <div className="col wide cs-page">
            <CharacterSheet initial={ch} despair={despair} pool={{ key: pool.adventureId, label: pool.title }} playerName={access.ownerName ?? ""} sheet={buildSheet(hero, cards)} conditions={ruleConditions()} />
          </div>
        );
      }
    }
  }
  const gm = adventure.viewerRole === "gm";
  return (
    <main id="main" className="vtt-main">
      <h1 className="sr-only">{adventure.title}: game</h1>
      <PlayTabs
        game={<div className="vtt-root"><SceneStage adventureId={aid} /></div>}
        second={gm ? "dashboard" : "hero"}
        hero={gm ? <GmDashboard id={id} aid={aid} view={view} adventure={adventure} group={group} userId={userId} /> : sheet}
        map={
          <div className="col dash">
            <h2 className="dash-h">Galaxy map</h2>
            <p className="lede">The Galaxy map is coming. When it arrives you will find your place in the galaxy here.</p>
          </div>
        }
        feed={<RollFeed adventureId={aid} defaultOpen />}
      />
    </main>
  );
}
