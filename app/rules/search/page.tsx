import Link from "next/link";
import { RULES } from "@/lib/rules/data";
import { markPieces, searchRules } from "@/lib/rules/search";

export const metadata = { title: "Search the rules" };

export default async function RulesSearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 100);
  const hits = searchRules(RULES.sections, q);
  return (
    <main id="main" className="rules-search">
      <h1>Search the rules</h1>
      <form action="/rules/search" role="search" className="rules-search-form">
        <label htmlFor="rq" className="sr-only">Search the rules</label>
        <input id="rq" name="q" type="search" defaultValue={q} placeholder="e.g. Despair, short rest, Fury" autoComplete="off" />
        <button className="btn" type="submit">Search</button>
      </form>
      {q.trim() && (
        <p className="muted" aria-live="polite">
          {hits.length ? `${hits.length} ${hits.length === 1 ? "section" : "sections"} found for “${q}”.` : `Nothing found for “${q}”. Try fewer or shorter words.`}
        </p>
      )}
      <ul className="rules-hits">
        {hits.map((h) => (
          <li key={h.id}>
            <Link href={h.part === h.id ? `/rules/${h.id}` : `/rules/${h.part}#${h.id}`} className="rules-hit-title">{h.title}</Link>
            {h.trail.length > 0 && <p className="rules-hit-trail">{h.trail.join(" › ")}</p>}
            {h.snippet && (
              <p className="rules-hit-snippet">
                {markPieces(h.snippet, q).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="section"><Link className="standalone" href="/rules">Back to the rules</Link></p>
    </main>
  );
}
