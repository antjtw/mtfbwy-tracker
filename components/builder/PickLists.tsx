"use client";

import { useId, useState } from "react";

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

function useFilter(items: readonly PickItem[], value: string | undefined) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = words.length
    ? items.filter((i) => i.id === value || words.every((w) => [i.name, i.blurb, ...(i.tags ?? []), ...(i.features ?? []).map((f) => f.name), ...(i.details ?? [])].join(" ").toLowerCase().includes(w)))
    : items;
  return { query, setQuery, words, shown };
}

function Filter({ legend, query, setQuery, shown, total, words, hint }: { legend: string; query: string; setQuery: (q: string) => void; shown: number; total: number; words: string[]; hint?: string }) {
  const id = useId();
  return (
    <div className="field choice-filter">
      <label htmlFor={id}>Filter {legend.toLowerCase()}</label>
      <input id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={hint ?? "Name, trait or skill, e.g. STR or Stealth"} autoComplete="off" />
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

const Features = ({ features }: { features: NonNullable<PickItem["features"]> }) => (
  <dl className="pick-features">
    {features.map((f) => (
      <div key={f.name}>
        <dt>{f.name}</dt>
        <dd>{f.text}</dd>
      </div>
    ))}
  </dl>
);

/**
 * Species as cards, from the Figma "Select a species" design: portrait, name, a line of text, gold tags, and how many other features.
 * The whole summary is one button (pressed = chosen). The chosen card opens to show its features and anything it asks you to decide.
 */
export function SpeciesCards({ legend, items, value, onSelect, extra }: { legend: string; items: readonly PickItem[]; value: string | undefined; onSelect: (id: string) => void; extra?: (id: string) => React.ReactNode }) {
  const { query, setQuery, words, shown } = useFilter(items, value);
  return (
    <section className="choice-set" aria-label={legend}>
      <Filter legend={legend} query={query} setQuery={setQuery} shown={shown.length} total={items.length} words={words} />
      <Groups
        cards
        items={shown}
        render={(i) => {
          const chosen = value === i.id;
          const others = i.features?.length ?? 0;
          return (
            <article className={`species-card ${chosen ? "chosen" : ""}`}>
              <div className="species-summary">
                <div className="species-art" aria-hidden="true">{i.image ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.image} alt="" /> : <span>{i.name[0]}</span>}</div>
                <div className="species-text">
                  <h4 className="species-name">
                    <button type="button" className="species-select" aria-pressed={chosen} onClick={() => onSelect(i.id)}>
                      {i.name}
                      {chosen && <span className="species-picked"> (selected)</span>}
                    </button>
                  </h4>
                  {i.blurb && <p>{i.blurb}</p>}
                  <div className="species-tags">
                    {(i.tags ?? []).map((t) => <span key={t} className="gold-tag">{t}</span>)}
                    {others > 0 && <span className="species-more">{chosen ? `${others} ${others === 1 ? "feature" : "features"}` : `+ ${others} ${others === 1 ? "feature" : "features"}`}</span>}
                  </div>
                </div>
              </div>
              {chosen && (
                <div className="species-open">
                  {i.features && i.features.length > 0 && <Features features={i.features} />}
                  {i.details?.map((d) => <p key={d} className="pick-detail">{d}</p>)}
                  {extra?.(i.id)}
                </div>
              )}
            </article>
          );
        }}
      />
    </section>
  );
}

/**
 * Origins and careers as a plain list: name, description, what it gives as tags, its features in full, then a button to choose it.
 * A line between each. The chosen item shows "Selected" and opens to anything it asks you to decide.
 */
export function PickRows({ legend, noun, items, value, onSelect, extra }: { legend: string; noun: string; items: readonly PickItem[]; value: string | undefined; onSelect: (id: string) => void; extra?: (id: string) => React.ReactNode }) {
  const { query, setQuery, words, shown } = useFilter(items, value);
  const base = useId();
  return (
    <section className="choice-set" aria-label={legend}>
      <Filter legend={legend} query={query} setQuery={setQuery} shown={shown.length} total={items.length} words={words} />
      <Groups
        items={shown}
        render={(i) => {
          const chosen = value === i.id;
          const headingId = `${base}-${i.id}`;
          return (
            <article className={`pick-row ${chosen ? "chosen" : ""}`}>
              <h4 id={headingId} className="pick-name">{i.name}</h4>
              {i.blurb && <p className="pick-blurb">{i.blurb}</p>}
              {i.tags && i.tags.length > 0 && <div className="species-tags">{i.tags.map((t) => <span key={t} className="gold-tag">{t}</span>)}</div>}
              {i.features && i.features.length > 0 && <Features features={i.features} />}
              {i.details?.map((d) => <p key={d} className="pick-detail">{d}</p>)}
              {chosen && extra?.(i.id)}
              <button type="button" className={`btn ${chosen ? "chosen-btn" : ""}`} aria-pressed={chosen} aria-describedby={headingId} onClick={() => onSelect(i.id)}>
                {chosen ? "Selected" : `Select this ${noun}`}
              </button>
            </article>
          );
        }}
      />
    </section>
  );
}
