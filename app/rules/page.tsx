import Image from "next/image";
import Link from "next/link";
import { PageHeading } from "@/components/PageHeading";
import { HashRedirect } from "@/components/rules/HashRedirect";
import { CARDS, INTRO_ID, MORE_IDS, PLAYLIST } from "@/lib/rules/directory";
import { partIndex, RULES } from "@/lib/rules/data";

export const metadata = { title: "Rules" };

const index = partIndex();

/** The way in to the rulebook: an introduction, then a card for each part. Each opens its own page with the contents beside it. */
export default function RulesPage() {
  const byId = Object.fromEntries(RULES.sections.map((s) => [s.id, s]));
  const intro = byId[INTRO_ID];
  return (
    <main id="main">
      <HashRedirect parts={index} />
      <div className="rules-home">
        <PageHeading title="Rules">
          <form action="/rules/search" role="search" className="rules-search-form rules-home-search">
            <label htmlFor="rq" className="sr-only">Search the rules</label>
            <input id="rq" name="q" type="search" placeholder="Search the rules" autoComplete="off" />
            <button className="btn" type="submit">Search</button>
          </form>
        </PageHeading>

        {intro && (
          <Link href={`/rules/${intro.id}`} className="rules-intro-link">
            <span>Intro</span>
            <span aria-hidden="true">→</span>
            <span className="sr-only">: {intro.title}</span>
          </Link>
        )}

        <ul className="rules-cards">
          {CARDS.map((c) => {
            const part = byId[c.id];
            if (!part) return null;
            return (
              <li key={c.id}>
                <Link href={`/rules/${c.id}`} className="rules-card">
                  <strong>{c.label}</strong>
                  <span className="rules-card-blurb">{c.blurb}</span>
                  <span className="rules-card-image" aria-hidden="true">
                    {c.image && <Image src={c.image} alt="" width={800} height={450} sizes="(max-width: 600px) 100vw, 260px" />}
                  </span>
                  <span className="sr-only">: {part.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="rules-more">
          {MORE_IDS.map((id) => byId[id] && <Link key={id} href={`/rules/${id}`}>{byId[id].title}</Link>)}
          <a href={PLAYLIST.href} target="_blank" rel="noopener noreferrer">{PLAYLIST.label}<span className="sr-only"> (opens in a new tab)</span></a>
        </p>
        <p className="rules-source">
          From {RULES.source.title}, updated {new Date(RULES.source.editedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.
        </p>
      </div>
    </main>
  );
}
