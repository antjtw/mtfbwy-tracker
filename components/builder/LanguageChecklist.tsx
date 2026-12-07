"use client";

import { useId, useState } from "react";
import { LANGUAGE_BY_NAME, LANGUAGES, norm } from "@/lib/hero/data/languages";
import { packOfBook } from "@/lib/hero/packs";
import { BOOKS } from "@/lib/hero/data/species";

/**
 * Several languages from one list: a tick box on the left of each row, a count at the top, and your own at the end.
 * Once the most are chosen the rest wait until you untick one. The page's Continue button moves on.
 */
export function LanguageChecklist({ values, n, onChange, speaks, understands, taken, packs }: { values: readonly string[]; n: number; onChange: (names: string[]) => void; speaks: readonly string[]; understands: readonly string[]; taken: readonly string[]; packs?: readonly string[] }) {
  const base = useId();
  const [customs, setCustoms] = useState<string[]>(() => values.filter((v) => !LANGUAGE_BY_NAME[norm(v)]));
  const ticked = values.filter((v) => LANGUAGE_BY_NAME[norm(v)]);
  const total = ticked.length + customs.filter((c) => c.trim()).length;
  const full = total >= n;

  const have = new Set([...speaks, ...understands, ...taken].map(norm));
  const available = LANGUAGES.filter((l) => !have.has(norm(l.name)) && (!packs || packs.includes(packOfBook(l.book))));
  const groups = [...new Set(available.map((l) => l.book))].sort((a, b) => BOOKS.indexOf(a) - BOOKS.indexOf(b));

  const emit = (t: string[], c: string[]) => onChange([...t, ...c.map((x) => x.trim()).filter(Boolean)]);
  const toggle = (name: string) => emit(ticked.includes(name) ? ticked.filter((x) => x !== name) : [...ticked, name], customs);
  const setCustom = (i: number, v: string) => {
    const next = customs.map((c, j) => (j === i ? v : c));
    setCustoms(next);
    emit(ticked, next);
  };
  const addCustom = () => setCustoms((c) => [...c, ""]);
  const removeCustom = (i: number) => {
    const next = customs.filter((_, j) => j !== i);
    setCustoms(next);
    emit(ticked, next);
  };

  return (
    <div className="lang-picker">
      {(speaks.length > 0 || understands.length > 0) && (
        <section className="lang-have" aria-labelledby={`${base}-have`}>
          <h2 id={`${base}-have`} className="task-heading">Languages you already have</h2>
          <ul>
            {speaks.map((x) => <li key={x}>{x}</li>)}
            {understands.map((x) => <li key={x}>{x} <span className="lang-note">(understand only)</span></li>)}
          </ul>
        </section>
      )}

      <section aria-labelledby={`${base}-pick`}>
        <h2 id={`${base}-pick`} className="task-heading">Choose up to {n} languages</h2>
        <p className="hint" aria-live="polite">Chosen {total} of {n}. From the Vox Astrum, or add your own at the end.</p>
        {groups.map((book) => (
          <div key={book} className="pick-group">
            <h3 className="choice-letter">{book}</h3>
            <ul className="lang-list">
              {available.filter((l) => l.book === book).map((l) => {
                const on = ticked.includes(l.name);
                const off = full && !on;
                return (
                  <li key={l.id} className={`lang-row check-row ${on ? "chosen" : ""} ${off ? "disabled" : ""}`}>
                    <label className="check">
                      <input type="checkbox" checked={on} disabled={off} onChange={() => toggle(l.name)} />
                      <span className="lang-text">
                        <strong>{l.name}</strong>
                        <span className="lang-summary">{l.summary}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        <div className="pick-group">
          <h3 className="choice-letter">Other</h3>
          <ul className="lang-list">
            {customs.map((c, i) => (
              <li key={i} className="lang-row custom-row">
                <div className="field">
                  <label htmlFor={`${base}-c${i}`}>Language of your own{customs.length > 1 ? ` ${i + 1}` : ""}</label>
                  <input id={`${base}-c${i}`} value={c} maxLength={60} autoComplete="off" onChange={(e) => setCustom(i, e.target.value)} />
                </div>
                <button type="button" className="link-action" onClick={() => removeCustom(i)}>Remove<span className="sr-only"> language {i + 1}</span></button>
              </li>
            ))}
            <li className="lang-row">
              <div className="lang-text">
                <strong>Another language</strong>
                <p className="lang-summary">A language that isn’t listed. Add one of your own.</p>
              </div>
              <button type="button" className="link-action" disabled={full} onClick={addCustom}>Add your own</button>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
