import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EquipmentPicker } from "@/components/builder/EquipmentPicker";
import { PageHeading } from "@/components/PageHeading";
import { accessFor } from "@/lib/accounts/heroAccess";
import { isOwnedHeroId } from "@/lib/accounts/heroStore";
import { ensureHero } from "@/lib/hero/ensure";
import { careerGear, equipmentChoices, startingTier } from "@/lib/hero/equipment";
import { creationIssues } from "@/lib/hero/levelup";

export const dynamic = "force-dynamic";

export const metadata = { title: "Select equipment" };

export default async function EquipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) redirect(`${isOwnedHeroId(id) ? "/log-in" : "/code"}?next=${encodeURIComponent(`/c/${id}/equipment`)}`);
  const character = await access.store.character(id);
  if (!character) notFound();
  const got = await ensureHero(access.store, character);
  const back = <p className="section"><Link className="standalone" href={`/c/${id}`}>Back to the sheet</Link></p>;
  if ("error" in got) {
    return (
      <main id="main"><div className="col wide"><div className="builder-col">
        <PageHeading title="Couldn’t open equipment"><p className="lede">{character.name} doesn’t have a Hero yet and one couldn’t be created.</p></PageHeading>
        <p className="err-text" role="alert">{got.error}</p>
        {back}
      </div></div></main>
    );
  }
  const hero = got.hero;
  if (!hero.career.id || creationIssues(hero).length) {
    return (
      <main id="main"><div className="col wide"><div className="builder-col">
        <PageHeading title="Choose your career first"><p className="lede">Your career decides what you can pick, and it isn’t settled yet.</p></PageHeading>
        <p className="section"><Link className="btn" href={`/c/${id}/edit`}>Finish {character.name}</Link></p>
        {back}
      </div></div></main>
    );
  }
  const choices = equipmentChoices(hero.career.id, startingTier(hero));
  if (!choices) notFound();
  return (
    <main id="main">
      <div className="col wide"><div className="builder-col">
        <EquipmentPicker characterId={id} characterName={character.name} level={hero.startingLevel} choices={choices} gear={careerGear(hero.career.id)} equipment={hero.equipment ?? {}} />
      </div></div>
    </main>
  );
}
