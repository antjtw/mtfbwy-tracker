"use client";

import { useId, useRef, useState } from "react";
import { LANGUAGE_BY_NAME, LANGUAGES, norm } from "@/lib/hero/data/languages";
import { BOOKS } from "@/lib/hero/data/species";
import { packOfBook } from "@/lib/hero/packs";

/**
 * Add a language: what you already have, then the Vox Astrum as a list (name, a line about it, and a "Select this language" link on the right),
 * with "Other" at the bottom for a language of your own. Choosing one moves on; Other asks for a name first.
 */
export function LanguagePicker({ value, onSelect, speaks, understands, taken, packs }: { value: string; onSelect: (name: string) => void; speaks: readonly string[]; understands: readonly string[]; taken: readonly string[]; packs?: readonly string[] }) {
  const base = useId();
  const known = LANGUAGE_BY_NAME[norm(value)];
  const [other, setOther] = useState<boolean>(() => !!value && !known);
  const [custom, setCustom] = useState(known ? "" : value);
  const otherInput = useRef<HTMLInputElement>(null);

  const have = new Set([...speaks, ...understands, ...taken].map(norm));
  const available = LANGUAGES.filter((l) => !have.has(norm(l.name)) && (!packs || packs.includes(packOfBook(l.book))));
  const groups = [...new Set(available.map((l) => l.book))].sort((a, b) => BOOKS.indexOf(a) - BOOKS.indexOf(b));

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
                      <strong id={`${base}-${l.id}`}>{l.name}{chosen && <span className="species-picked"> (selected)</span>}</strong>
                      <p>{l.summary}</p>
                    </div>
                    <button type="button" className="link-action" aria-describedby={`${base}-${l.id}`} onClick={() => onSelect(l.name)}>
                      {chosen ? "Keep this language" : "Select this language"}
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
                  <form
                    className="lang-other"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (custom.trim()) onSelect(custom.trim());
                    }}
                  >
                    <div className="field">
                      <label htmlFor={`${base}-other-input`}>Name the language</label>
                      <input id={`${base}-other-input`} ref={otherInput} value={custom} maxLength={60} autoComplete="off" onChange={(e) => setCustom(e.target.value)} />
                    </div>
                    <button className="btn" type="submit" disabled={!custom.trim()}>Add this language</button>
                  </form>
                )}
              </div>
              {!other && (
                <button
                  type="button"
                  className="link-action"
                  aria-describedby={`${base}-other`}
                  onClick={() => {
                    setOther(true);
                    setTimeout(() => otherInput.current?.focus(), 0);
                  }}
                >
                  Add your own
                </button>
              )}
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
