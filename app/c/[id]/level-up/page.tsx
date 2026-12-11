import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { LevelUp } from "@/components/builder/LevelUp";
import { PageHeading } from "@/components/PageHeading";
import { accessFor } from "@/lib/accounts/heroAccess";
import { packsFor } from "@/lib/accounts/packsFor";
import { isOwnedHeroId } from "@/lib/accounts/heroStore";
import { ensureHero } from "@/lib/hero/ensure";
import { creationIssues, levelInfo, levelToWorkOn } from "@/lib/hero/levelup";

export const dynamic = "force-dynamic";

export const metadata = { title: "Level up" };

export default async function LevelUpPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ level?: string }> }) {
  const { id } = await params;
  const { level: levelParam } = await searchParams;
  const access = await accessFor(id);
  if (!access) redirect(`${isOwnedHeroId(id) ? "/log-in" : "/code"}?next=${encodeURIComponent(`/c/${id}/level-up`)}`);
  const { store, userId } = access;
  const packs = userId ? [...(await packsFor(userId))] : undefined;
  const character = await store.character(id);
  if (!character) notFound();
  const got = await ensureHero(store, character);
  if ("error" in got) {
    return (
      <main id="main">
        <div className="col wide"><div className="builder-col">
          <PageHeading title="Couldn’t open level up"><p className="lede">{character.name} doesn’t have a Hero yet and one couldn’t be created.</p></PageHeading>
          <p className="err-text" role="alert">{got.error}</p>
          <p className="section"><Link className="standalone" href={`/c/${id}`}>Back to the tracker</Link></p>
        </div></div>
      </main>
    );
  }
  const hero = got.hero;

  const back = (
    <p className="section"><Link className="standalone" href={`/c/${id}`}>Back to the tracker</Link></p>
  );
  const unfinished = creationIssues(hero);
  if (unfinished.length) {
    return (
      <main id="main">
        <div className="col wide"><div className="builder-col">
          <PageHeading title="Finish your Hero first"><p className="lede">Level-ups build on your starting choices, and a few are still open.</p></PageHeading>
          <ul className="plain-list">{unfinished.map((i, n) => <li key={n}>{i.message}</li>)}</ul>
          <p className="section"><Link className="btn" href={`/c/${id}/edit`}>Finish {character.name}</Link></p>
          {back}
        </div></div>
      </main>
    );
  }
  const level = Number(levelParam) || levelToWorkOn(hero);
  const info = level ? levelInfo(hero, level) : null;
  if (!level || !info) {
    return (
      <main id="main">
        <div className="col wide"><div className="builder-col">
          <PageHeading title="Nothing to level up"><p className="lede">{character.name} is at the highest level, or that level isn’t open yet.</p></PageHeading>
          {back}
        </div></div>
      </main>
    );
  }
  // Only the cards of paths this Hero follows can come up on a level
  const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const followed = new Set(info.followed.map((f) => slug(f.pathName)));
  const cards = (await store.cards()).filter((c) => c.sourceType === "path" && followed.has(slug(c.path)));
  return (
    <main id="main">
      <div className="col wide"><div className="builder-col">
        <Suspense>
          <LevelUp characterId={id} characterName={character.name} hero={hero} level={level} cards={cards} packs={packs} />
        </Suspense>
      </div></div>
    </main>
  );
}
