"use client";

import { useId, useRef, useState } from "react";
import { LANGUAGE_BY_NAME, LANGUAGES, norm, type Language } from "@/lib/hero/data/languages";
import { BOOKS } from "@/lib/hero/data/species";

/**
 * Add a language: what you already have, then the Vox Astrum as a list (name, a line about it, and a button to choose it on the right),
 * with "Other" at the bottom for a language of your own. The answer is stored as the language's name, or the words typed for Other.
 */
export function LanguagePicker({ value, onChange, speaks, understands, taken }: { value: string; onChange: (name: string) => void; speaks: readonly string[]; understands: readonly string[]; taken: readonly string[] }) {
  const base = useId();
  const known = LANGUAGE_BY_NAME[norm(value)];
  const [other, setOther] = useState<boolean>(() => !!value && !known);
  const otherInput = useRef<HTMLInputElement>(null);

  const have = new Set([...speaks, ...understands, ...taken].map(norm));
  const available = LANGUAGES.filter((l) => !have.has(norm(l.name)));
  const groups = [...new Set(available.map((l) => l.book))].sort((a, b) => BOOKS.indexOf(a) - BOOKS.indexOf(b));

  const choose = (l: Language) => {
    setOther(false);
    onChange(l.name);
  };

  return (
    <div className="lang-picker">
      {(speaks.length > 0 || understands.length > 0) && (
        <section className="lang-have" aria-labelledby={`${base}-have`}>
          <h2 id={`${base}-have`} className="task-heading">Languages you already have</h2>
          <ul>
            {speaks.map((n) => <li key={n}>{n}</li>)}
            {understands.map((n) => <li key={n}>{n} <span className="lang-note">(understand only)</span></li>)}
          </ul>
        </section>
      )}

      <section aria-labelledby={`${base}-pick`}>
        <h2 id={`${base}-pick`} className="task-heading">Choose a language</h2>
        <p className="hint">From the Vox Astrum. Pick one, or add your own at the end.</p>
        {groups.map((book) => (
          <div key={book} className="pick-group">
            <h3 className="choice-letter">{book}</h3>
            <ul className="lang-list">
              {available.filter((l) => l.book === book).map((l) => {
                const chosen = !other && known?.id === l.id;
                return (
                  <li key={l.id} className={`lang-row ${chosen ? "chosen" : ""}`}>
                    <div className="lang-text">
                      <strong id={`${base}-${l.id}`}>{l.name}</strong>
                      <p>{l.summary}</p>
                      <details className="read-more">
                        <summary>Read more<span className="sr-only"> about {l.name}</span></summary>
                        <p>{l.text}</p>
                      </details>
                    </div>
                    <button type="button" className={`btn ${chosen ? "chosen-btn" : ""}`} aria-pressed={chosen} aria-describedby={`${base}-${l.id}`} onClick={() => choose(l)}>
                      {chosen ? "Selected" : "Select this language"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        <div className="pick-group">
          <h3 className="choice-letter">Other</h3>
          <ul className="lang-list">
            <li className={`lang-row ${other ? "chosen" : ""}`}>
              <div className="lang-text">
                <strong id={`${base}-other`}>Another language</strong>
                <p>A language that isn’t listed. Add one of your own.</p>
                {other && (
                  <div className="field">
                    <label htmlFor={`${base}-other-input`}>Name the language</label>
                    <input id={`${base}-other-input`} ref={otherInput} value={known ? "" : value} maxLength={60} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
                  </div>
                )}
              </div>
              <button
                type="button"
                className={`btn ${other ? "chosen-btn" : ""}`}
                aria-pressed={other}
                aria-describedby={`${base}-other`}
                onClick={() => {
                  setOther(true);
                  if (known) onChange("");
                  setTimeout(() => otherInput.current?.focus(), 0);
                }}
              >
                {other ? "Selected" : "Select other"}
              </button>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
