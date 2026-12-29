"use client";

import { useId, useMemo, useState } from "react";
import galaxyData from "@/lib/nav/galaxy.json";
import type { Galaxy } from "@/lib/nav/types";

const systems = (galaxyData as unknown as Galaxy).systems;

/** A search box over all the systems, matching name or grid square. Pick with the keyboard or a tap. */
export function SystemPicker({ label, hint, value, onChange, exclude = [], placeholder }: { label: string; hint?: string; value: string | null; onChange: (id: string | null) => void; exclude?: string[]; placeholder?: string }) {
  const uid = useId();
  const current = value ? systems.find((s) => s.id === value) : null;
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const hits = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (!q) return [];
    const starts = systems.filter((s) => !exclude.includes(s.id) && (s.name.toLowerCase().startsWith(q) || s.grid.toLowerCase() === q));
    const has = systems.filter((s) => !exclude.includes(s.id) && !starts.includes(s) && (s.name.toLowerCase().includes(q) || s.grid.toLowerCase().includes(q)));
    return [...starts, ...has].slice(0, 8);
  }, [text, exclude]);
  const pick = (id: string) => {
    onChange(id);
    setText("");
    setOpen(false);
  };
  return (
    <div className="field gx-picker">
      <label htmlFor={`${uid}-in`}>{label}</label>
      {hint && <p className="hint" id={`${uid}-hint`}>{hint}</p>}
      {current && !open ? (
        <p className="gx-chosen">
          <strong>{current.name}</strong> <span className="gx-sub">{current.grid}, {current.region}</span>{" "}
          <button type="button" className="link-action" onClick={() => onChange(null)}>Change<span className="sr-only"> {label.toLowerCase()}</span></button>
        </p>
      ) : (
        <>
          <input
            id={`${uid}-in`}
            role="combobox"
            aria-expanded={open && hits.length > 0}
            aria-controls={`${uid}-list`}
            aria-autocomplete="list"
            aria-describedby={hint ? `${uid}-hint` : undefined}
            aria-activedescendant={open && hits[at] ? `${uid}-o${at}` : undefined}
            autoComplete="off"
            placeholder={placeholder}
            value={text}
            onChange={(e) => { setText(e.target.value); setOpen(true); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { setAt((i) => Math.min(hits.length - 1, i + 1)); e.preventDefault(); }
              else if (e.key === "ArrowUp") { setAt((i) => Math.max(0, i - 1)); e.preventDefault(); }
              else if (e.key === "Enter" && open && hits[at]) { pick(hits[at].id); e.preventDefault(); }
              else if (e.key === "Escape") setOpen(false);
            }}
          />
          {open && hits.length > 0 && (
            <ul className="gx-hits" role="listbox" id={`${uid}-list`}>
              {hits.map((s, i) => (
                <li key={s.id} role="option" id={`${uid}-o${i}`} aria-selected={i === at} onMouseDown={(e) => { e.preventDefault(); pick(s.id); }}>
                  {s.name} <span className="gx-sub">{s.grid}, {s.region}{s.locked ? ", locked" : ""}</span>
                </li>
              ))}
            </ul>
          )}
          {open && text.trim() && hits.length === 0 && <p className="hint">No system matches that.</p>}
        </>
      )}
    </div>
  );
}
