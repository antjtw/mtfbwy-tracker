"use client";

import { useId, useState } from "react";
import { parseRichText } from "../../lib/hero/richText";

export interface PickItem {
  id: string;
  name: string;
  /** Heading the item sits under (the book it comes from); items with none sit in one list */
  group?: string;
  blurb?: string;
  /** Short gold tags: "STR +1", "Proficient in Survival" */
  tags?: readonly string[];
  /** Named abilities with their rules text */
  features?: readonly { name: string; text: string }[];
  /** Plain lines under the features (starting gear, thresholds) */
  details?: readonly string[];
  /** Portrait for a species card */
  image?: string;
}

/** Long lists get a filter; short ones don't need one */
const FILTER_OVER = 8;

function useFilter(items: readonly PickItem[], value: string | undefined) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = words.length
    ? items.filter((i) => i.id === value || words.every((w) => [i.name, i.blurb, ...(i.tags ?? []), ...(i.features ?? []).map((f) => f.name), ...(i.details ?? [])].join(" ").toLowerCase().includes(w)))
    : items;
  return { query, setQuery, words, shown };
}

function Filter({ legend, query, setQuery, shown, total, words }: { legend: string; query: string; setQuery: (q: string) => void; shown: number; total: number; words: string[] }) {
  const id = useId();
  return (
    <div className="field choice-filter">
      <label htmlFor={id}>Filter {legend.toLowerCase()}</label>
      <input id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, trait or skill, e.g. STR or Stealth" autoComplete="off" />
      <p className="choice-hint" aria-live="polite">{words.length ? (shown ? `Showing ${shown} of ${total}` : "Nothing matches") : `${total} to choose from`}</p>
    </div>
  );
}

function Groups({ items, render, cards }: { items: readonly PickItem[]; render: (i: PickItem) => React.ReactNode; cards?: boolean }) {
  const groups = [...new Set(items.map((i) => i.group ?? ""))];
  return (
    <>
      {groups.map((g) => (
        <div key={g} className="pick-group">
          {g && <h3 className="choice-letter">{g}</h3>}
          <ul className={`pick-list ${cards ? "cards" : "rows"}`}>{items.filter((i) => (i.group ?? "") === g).map((i) => <li key={i.id}>{render(i)}</li>)}</ul>
        </div>
      ))}
    </>
  );
}

/** A feature's rules text laid out as paragraphs, lists and tables */
function RichText({ text }: { text: string }) {
  return (
    <>
      {parseRichText(text).map((b, i) => {
        if (b.type === "p") return <p key={i}>{b.text}</p>;
        if (b.type === "table")
          return (
            <table key={i} className="feature-table">
              <thead><tr>{b.rows[0].map((c, j) => <th key={j}>{c}</th>)}</tr></thead>
              <tbody>{b.rows.slice(1).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
            </table>
          );
        const List = b.type;
        return (
          <List key={i}>
            {b.items.map((it, j) => (
              <li key={j}>
                {it.text}
                {it.sub.length > 0 && <ul>{it.sub.map((x, k) => <li key={k}>{x}</li>)}</ul>}
              </li>
            ))}
          </List>
        );
      })}
    </>
  );
}

const Features = ({ features }: { features: NonNullable<PickItem["features"]> }) => (
  <dl className="pick-features">
    {features.map((f) => (
      <div key={f.name}>
        <dt>{f.name}</dt>
        <dd><RichText text={f.text} /></dd>
      </div>
    ))}
  </dl>
);

/** The way to choose: a text link that makes the choice and moves on. The one already chosen says so and offers to keep it. */
function SelectLink({ noun, chosen, describedBy, onSelect }: { noun: string; chosen: boolean; describedBy: string; onSelect: () => void }) {
  return (
    <button type="button" className="link-action" aria-describedby={describedBy} onClick={onSelect}>
      {chosen ? `Keep this ${noun}` : `Select this ${noun}`}
    </button>
  );
}

/**
 * Species as cards, from the Figma "Select a species" design: portrait, name, a line of text, gold tags, and how many other features
 * (which open to read). Each card ends in a "Select this species" link that chooses it and moves on.
 */
export function SpeciesCards({ legend, items, value, onSelect }: { legend: string; items: readonly PickItem[]; value: string | undefined; onSelect: (id: string) => void }) {
  const { query, setQuery, words, shown } = useFilter(items, value);
  const base = useId();
  return (
    <section className="choice-set" aria-label={legend}>
      <Filter legend={legend} query={query} setQuery={setQuery} shown={shown.length} total={items.length} words={words} />
      <Groups
        cards
        items={shown}
        render={(i) => {
          const chosen = value === i.id;
          const others = i.features?.length ?? 0;
          const headingId = `${base}-${i.id}`;
          return (
            <article className={`species-card ${chosen ? "chosen" : ""}`}>
              <div className="species-summary">
                <div className="species-art" aria-hidden="true">{i.image ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.image} alt="" /> : <span>{i.name[0]}</span>}</div>
                <div className="species-text">
                  <h4 id={headingId} className="species-name">
                    {i.name}
                    {chosen && <span className="species-picked"> (selected)</span>}
                  </h4>
                  {i.blurb && <p>{i.blurb}</p>}
                  <div className="species-tags">
                    {(i.tags ?? []).map((t) => <span key={t} className="gold-tag">{t}</span>)}
                  </div>
                  {others > 0 && (
                    <details className="species-more-details">
                      <summary>+ {others} {others === 1 ? "feature" : "features"}<span className="sr-only"> of {i.name}</span></summary>
                      <Features features={i.features!} />
                      {i.details?.map((d) => <p key={d} className="pick-detail">{d}</p>)}
                    </details>
                  )}
                  <SelectLink noun="species" chosen={chosen} describedBy={headingId} onSelect={() => onSelect(i.id)} />
                </div>
              </div>
            </article>
          );
        }}
      />
    </section>
  );
}

/**
 * A plain list for origins, careers and any choice from a handful of options: name, description, what it gives as tags, its features in full,
 * then a "Select this ..." link that chooses it and moves on. A line between each.
 */
export function PickRows({ legend, noun, items, value, onSelect, note }: { legend: string; noun: string; items: readonly PickItem[]; value: string | undefined; onSelect: (id: string) => void; note?: React.ReactNode }) {
  const { query, setQuery, words, shown } = useFilter(items, value);
  const base = useId();
  return (
    <section className="choice-set" aria-label={legend}>
      {items.length > FILTER_OVER && <Filter legend={legend} query={query} setQuery={setQuery} shown={shown.length} total={items.length} words={words} />}
      {note}
      <Groups
        items={shown}
        render={(i) => {
          const chosen = value === i.id;
          const headingId = `${base}-${i.id}`;
          return (
            <article className={`pick-row ${chosen ? "chosen" : ""}`}>
              <h4 id={headingId} className="pick-name">
                {i.name}
                {chosen && <span className="species-picked"> (selected)</span>}
              </h4>
              {i.blurb && <p className="pick-blurb">{i.blurb}</p>}
              {i.tags && i.tags.length > 0 && <div className="species-tags">{i.tags.map((t) => <span key={t} className="gold-tag">{t}</span>)}</div>}
              {i.features && i.features.length > 0 && <Features features={i.features} />}
              {i.details?.map((d) => <p key={d} className="pick-detail">{d}</p>)}
              <SelectLink noun={noun} chosen={chosen} describedBy={headingId} onSelect={() => onSelect(i.id)} />
            </article>
          );
        }}
      />
    </section>
  );
}
