import Link from "next/link";
import { notFound } from "next/navigation";
import { RulesNav } from "@/components/rules/RulesNav";
import { SectionView } from "@/components/rules/SectionView";
import { navOf, RULES } from "@/lib/rules/data";

const nav = navOf(RULES.sections);

export function generateStaticParams() {
  return RULES.sections.map((s) => ({ part: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ part: string }> }) {
  const { part: id } = await params;
  const part = RULES.sections.find((s) => s.id === id);
  return { title: part ? `${part.title} · Rules` : "Rules" };
}

/** One part of the rulebook, with the contents beside it. Other parts are a link away. */
export default async function RulesPartPage({ params }: { params: Promise<{ part: string }> }) {
  const { part: id } = await params;
  const part = RULES.sections.find((s) => s.id === id);
  if (!part) notFound();
  return (
    <main id="main">
      <div className="rules-layout">
        <aside className="rules-side">
          <RulesNav nav={nav} current={part.id} />
        </aside>
        <div className="rules-content">
          <p className="rules-back"><Link className="standalone" href="/rules">All rules</Link></p>
          <h1 className="sr-only">{part.title}</h1>
          <SectionView s={part} />
          <p className="rules-source">
            From {RULES.source.title}, updated {new Date(RULES.source.editedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.
          </p>
        </div>
      </div>
    </main>
  );
}
