"use client";

import { useState } from "react";
import { MIXABLE_LABEL } from "@/lib/hero/ancestry";
import { grantTags } from "@/lib/hero/describe";
import type { Hero, Source, Species } from "@/lib/hero/types";
import { PickRows } from "./PickLists";

/**
 * The ancestral origin (or kind) page. For Human and any other species whose kinds are ancestral origins, a Hero may carry two
 * worlds (mixed ancestry, with the GM's agreement): the trait increase comes from one origin, the proficiency or feature from the
 * other. Choosing one origin writes `subspeciesId`; choosing the second writes `mixedWithId`.
 */
export function AncestryPicker({ species, value, available, onChange }: { species: Species; value: Hero["species"]; available: readonly Source[]; onChange: (next: Hero["species"]) => void }) {
  const label = species.subspeciesLabel ?? "Kind";
  const canMix = species.subspeciesLabel === MIXABLE_LABEL && available.length >= 2;
  const [mixing, setMixing] = useState(!!value.mixedWithId);
  const traitsOnly = (s: Source) => grantTags(s.grants.filter((g) => g.type === "trait_increase"), true);
  const restOnly = (s: Source) => grantTags(s.grants.filter((g) => g.type !== "trait_increase"), true);
  const item = (s: Source, tags: string[]) => ({ id: s.id, name: s.name, blurb: s.summary, tags });

  if (!canMix) {
    return <PickRows legend={label} noun={label.toLowerCase()} value={value.subspeciesId} onSelect={(id) => onChange({ ...value, subspeciesId: id })} items={available.map((s) => item(s, grantTags(s.grants, true)))} />;
  }
  return (
    <>
      <div className="check-row ancestry-mix">
        <label className="check">
          <input
            type="checkbox"
            checked={mixing}
            onChange={(e) => {
              setMixing(e.target.checked);
              if (!e.target.checked && value.mixedWithId) onChange({ id: value.id, subspeciesId: value.subspeciesId });
            }}
          />
          <span className="lang-text">
            <strong>Mixed ancestry</strong>
            <span className="lang-summary">Carry two worlds in your blood. With your GM’s agreement, take the trait increase from one origin and the proficiency or feature from another. Name both on your sheet.</span>
          </span>
        </label>
      </div>
      {mixing && <h2 className="ancestry-heading">Trait increase from</h2>}
      <PickRows
        legend={mixing ? "Trait increase from" : label}
        noun={label.toLowerCase()}
        value={value.subspeciesId}
        onSelect={(id) => onChange({ ...value, subspeciesId: id, ...(value.mixedWithId === id ? { mixedWithId: undefined } : {}) })}
        items={available.map((s) => item(s, mixing ? traitsOnly(s) : grantTags(s.grants, true)))}
      />
      {mixing && <h2 className="ancestry-heading">Proficiency or feature from</h2>}
      {mixing && (
        <PickRows
          legend="Proficiency or feature from"
          noun="second origin"
          value={value.mixedWithId}
          onSelect={(id) => onChange({ ...value, mixedWithId: id })}
          items={available.filter((s) => s.id !== value.subspeciesId).map((s) => item(s, restOnly(s)))}
        />
      )}
    </>
  );
}
