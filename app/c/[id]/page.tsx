import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { accessFor } from "@/lib/accounts/heroAccess";
import { accountsConfigured } from "@/lib/accounts/clients";
import { isOwnedHeroId, ownedHeroStore, readableHero } from "@/lib/accounts/heroStore";
import { getAccount } from "@/lib/accounts/session";
import { getStore } from "@/lib/store";
import { groupStore } from "@/lib/groups/store";
import { isAdventureMember } from "@/lib/groups/feed";
import { Tracker } from "@/components/Tracker";
import { CharacterSheet } from "@/components/sheet/CharacterSheet";
import { buildSheet } from "@/lib/hero/sheet";
import { ruleConditions } from "@/lib/rules/conditions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Hero sheet" };

export default async function TrackerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
  const here = `/c/${id}${tab ? `?tab=${encodeURIComponent(tab)}` : ""}`;
  // Someone else's Hero, read through an adventure group: the Games Master always, other players when its owner allows it
  if (isOwnedHeroId(id) && accountsConfigured()) {
    const account = await getAccount();
    if (account && !(await ownedHeroStore(account.userId).character(id).catch(() => null))) {
      const why = await groupStore().readAccess(id, account.userId).catch(() => null);
      const theirs = why ? await readableHero(id).catch(() => null) : null;
      if (why && theirs && theirs.character.tracked) {
        const base = getStore();
        const [despair, cards, pool] = await Promise.all([base.despair(), base.cards(), groupStore().poolForHero(id).catch(() => null)]);
        // Notifications only when the reader is in that Hero's adventure themselves: its GM, or someone with an active Hero in it. Being in the group is not enough.
        const inAdventure = pool ? await isAdventureMember(pool.adventureId, account.userId).catch(() => false) : false;
        return (
          <main id="main">
            <div className="col wide cs-page">
              <CharacterSheet
                initial={theirs.character}
                despair={despair}
                pool={pool ? { key: pool.adventureId, label: pool.title, live: pool.current && inAdventure } : undefined}
                playerName={theirs.ownerName}
                sheet={buildSheet(theirs.hero, cards)}
                conditions={ruleConditions()}
                readOnly
                readerNote={`You are reading ${theirs.ownerName}’s sheet${why === "gm" ? " as the Games Master" : ""}. You can look around, but you can’t change anything.`}
              />
              <p className="section"><Link className="standalone" href="/adventure-groups">Back to groups</Link></p>
            </div>
          </main>
        );
      }
    }
  }
  const access = await accessFor(id);
  if (!access) redirect(`${isOwnedHeroId(id) ? "/log-in" : "/code"}?next=${encodeURIComponent(here)}`);
  const { store, ownerName } = access;
  const [ch, despair, players, hero, cards] = await Promise.all([store.character(id), store.despair(), store.players(), store.hero(id), store.cards()]);
  if (!ch || !ch.tracked) notFound();
  const pool = isOwnedHeroId(id) ? await groupStore().poolForHero(id).catch(() => null) : null;

  const sheet = hero ? buildSheet(hero, cards) : undefined;
  const playerName = ownerName ?? players.find((p) => p.id === ch.player_id)?.name ?? "";
  const back = (
    <p className="section"><Link className="standalone" href={ownerName ? "/heroes" : `/p/${ch.player_id}`}>{ownerName ? "Back to my Heroes" : "Back to characters"}</Link></p>
  );

  // A Hero built in the builder gets the full sheet; older tracked characters keep the slot tracker
  if (sheet) {
    return (
      <main id="main">
        <div className="col wide cs-page">
          <CharacterSheet initial={ch} despair={despair} pool={pool ? { key: pool.adventureId, label: pool.title, live: pool.current } : undefined} playerName={playerName} sheet={sheet} conditions={ruleConditions()} />
          {back}
        </div>
      </main>
    );
  }
  return (
    <main id="main">
      <div className="col tracker">
        <Tracker initialTab={tab === "stats" || tab === "abilities" || tab === "inventory" ? tab : "slots"} initial={ch} despair={despair} playerName={playerName} />
        {back}
      </div>
    </main>
  );
}
