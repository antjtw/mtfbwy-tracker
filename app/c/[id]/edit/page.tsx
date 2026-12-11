import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Builder } from "@/components/builder/Builder";
import Link from "next/link";
import { PageHeading } from "@/components/PageHeading";
import { accessFor } from "@/lib/accounts/heroAccess";
import { isOwnedHeroId } from "@/lib/accounts/heroStore";
import { packsFor } from "@/lib/accounts/packsFor";
import { ensureHero } from "@/lib/hero/ensure";

export const dynamic = "force-dynamic";

export const metadata = { title: "Edit Hero" };

export default async function EditCharacterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) redirect(`${isOwnedHeroId(id) ? "/log-in" : "/code"}?next=${encodeURIComponent(`/c/${id}/edit`)}`);
  const { store, ownerName, userId } = access;
  const packs = userId ? [...(await packsFor(userId))] : undefined;
  const [character, players, allCards] = await Promise.all([store.character(id), store.players(), store.cards()]);
  if (!character) notFound();
  // A character with no Hero yet gets one built from its recorded build
  const got = await ensureHero(store, character);
  if ("error" in got) {
    return (
      <main id="main">
        <div className="col wide"><div className="builder-col">
          <PageHeading title="Couldn’t open the editor"><p className="lede">{character.name} doesn’t have a Hero yet and one couldn’t be created.</p></PageHeading>
          <p className="err-text" role="alert">{got.error}</p>
          <p className="section"><Link className="standalone" href={`/c/${id}`}>Back to the tracker</Link></p>
        </div></div>
      </main>
    );
  }
  const hero = got.hero;
  return (
    <main id="main">
      <div className="col wide">
        <div className="builder-col">
        <Suspense>
          <Builder
            cards={allCards.filter((c) => c.tier === 0)}
            playerId={character.player_id}
            playerName={ownerName ?? players.find((p) => p.id === character.player_id)?.name ?? ""}
            adventures={[]}
            edit={{ characterId: id, hero }}
            mine={!!ownerName}
            packs={packs}
          />
        </Suspense>
        </div>
      </div>
    </main>
  );
}
