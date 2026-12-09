"use client";

import type { RuleCondition } from "@/lib/rules/conditions";

/** Press a condition to say you have it; the rulebook's wording for each one you have sits underneath */
export function Conditions({ all, active, onChange }: { all: RuleCondition[]; active: string[]; onChange: (ids: string[]) => void }) {
  const toggle = (id: string) => onChange(active.includes(id) ? active.filter((x) => x !== id) : [...active, id]);
  const mine = all.filter((c) => active.includes(c.id));
  return (
    <div className="cs-conditions">
      <ul className="cs-chips" aria-label="Conditions">
        {all.map((c) => (
          <li key={c.id}>
            <button type="button" className="cs-chip" aria-pressed={active.includes(c.id)} onClick={() => toggle(c.id)}>{c.name}</button>
          </li>
        ))}
      </ul>
      {mine.length === 0 ? (
        <p className="hint">No conditions. Press one above when it applies.</p>
      ) : (
        <div className="cs-condition-list">
          {mine.map((c) => (
            <details key={c.id} className="fold">
              <summary><b>{c.name}</b></summary>
              <div className="rules-body" dangerouslySetInnerHTML={{ __html: c.html }} />
              <button type="button" className="link-action" onClick={() => toggle(c.id)}>Remove {c.name}</button>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
