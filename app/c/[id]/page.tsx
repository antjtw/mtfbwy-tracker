import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { accessFor } from "@/lib/accounts/heroAccess";
import { isOwnedHeroId } from "@/lib/accounts/heroStore";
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
  const access = await accessFor(id);
  if (!access) redirect(`${isOwnedHeroId(id) ? "/log-in" : "/code"}?next=${encodeURIComponent(here)}`);
  const { store, ownerName } = access;
  const [ch, despair, players, hero, cards] = await Promise.all([store.character(id), store.despair(), store.players(), store.hero(id), store.cards()]);
  if (!ch || !ch.tracked) notFound();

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
          <CharacterSheet initial={ch} despair={despair} playerName={playerName} sheet={sheet} conditions={ruleConditions()} />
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
