import { RulesNav } from "@/components/rules/RulesNav";
import { SectionView } from "@/components/rules/SectionView";
import { RULES, navOf } from "@/lib/rules/data";

export const metadata = { title: "Rules" };

const nav = navOf(RULES.sections);

/** The rulebook as one long page: parts, sections and sub-sections in order, with a contents tree that follows where you are. */
export default function RulesPage() {
  return (
    <main>
      <div className="rules-layout">
        <aside className="rules-side">
          <RulesNav nav={nav} />
        </aside>
        <div className="rules-content">
          <h1 className="sr-only">Rules</h1>
          {RULES.sections.map((s) => (
            <SectionView key={s.id} s={s} />
          ))}
          <p className="rules-source">
            From {RULES.source.title}, updated {new Date(RULES.source.editedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.
          </p>
        </div>
      </div>
    </main>
  );
}
