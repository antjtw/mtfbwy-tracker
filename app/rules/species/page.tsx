import Link from "next/link";
import { SPECIES_BY_BOOK, bookOf } from "@/lib/hero/data/species";
import { sourceFor } from "@/lib/hero/data/speciesSource";

export const metadata = { title: "Species" };

const FACT_ORDER = ["Ancestral origin", "Trait increases", "Species Damage Threshold", "Size", "Height", "Height and size", "Movement", "Lifespan"];

/** Every species with the rulebook's own text, by book. Read from content/species/species.json, the same file the builder uses. */
export default function SpeciesGuidePage() {
  const books = [...new Set(SPECIES_BY_BOOK.map(bookOf))];
  return (
    <main className="rules-search species-guide">
      <h1>Species</h1>
      <p className="lede">Every species in the rulebook and its source books. The Hero builder uses the same text.</p>
      <nav aria-label="Species" className="species-jump">
        <ul>
          {SPECIES_BY_BOOK.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.name}</a></li>)}
        </ul>
      </nav>
      {books.map((book) => (
        <section key={book} className="pick-group">
          <h2 className="choice-letter">{book}</h2>
          {SPECIES_BY_BOOK.filter((s) => bookOf(s) === book).map((s) => {
            const src = sourceFor(s.id);
            if (!src) return null;
            const facts = FACT_ORDER.filter((k) => src.facts[k]);
            return (
              <article key={s.id} id={s.id} className="pick-row species-entry">
                <h3 className="pick-name">{s.name}</h3>
                {src.blurb && <p className="pick-blurb">{src.blurb}</p>}
                <table className="feature-table">
                  <tbody>
                    {facts.map((k) => <tr key={k}><th scope="row">{k}</th><td>{src.facts[k]}</td></tr>)}
                    {src.languages && <tr><th scope="row">Languages spoken</th><td>{src.languages}</td></tr>}
                  </tbody>
                </table>
                {src.kinds && (
                  <>
                    <h4 className="pick-detail">{src.kinds.label.charAt(0).toUpperCase() + src.kinds.label.slice(1)}</h4>
                    <dl className="pick-features">
                      {src.kinds.options.map((o) => (
                        <div key={o.id}>
                          <dt>{o.name}</dt>
                          <dd>
                            {o.summary && <p>{o.summary}</p>}
                            {o.facts?.["Trait increases"] && <p>Trait increases: {o.facts["Trait increases"]}</p>}
                            {o.features.filter((f) => !/trait increase/i.test(f.name)).map((f) => <p key={f.name}><strong>{f.name}:</strong> {f.text}</p>)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
                {src.features.length > 0 && (
                  <dl className="pick-features">
                    {src.features.map((f) => <div key={f.name}><dt>{f.name}</dt><dd><p>{f.text}</p></dd></div>)}
                  </dl>
                )}
              </article>
            );
          })}
        </section>
      ))}
      <p className="section"><Link className="standalone" href="/rules">Back to the rules</Link></p>
    </main>
  );
}
