"use client";

import { featureSlug } from "@/lib/hero/data/features";
import { grantTags } from "@/lib/hero/describe";
import { halfFeatures, halfHumanProblems, otherHalfOf, otherHalves } from "@/lib/hero/halfHuman";
import { TRAITS, TRAIT_NAMES, type Hero, type Trait } from "@/lib/hero/types";
import { PickRows } from "./PickLists";
import { SPECIES_FEATURES } from "@/lib/hero/data/features";

/**
 * The second step of a Half-human: the species of the other parent, which of its trait increases moves (if the Hero wants one to),
 * and a feature the GM removes, if they do. Picking the other half drops any species choices made for a different one.
 */
export function HalfHumanPicker({ value, onChange }: { value: Hero["species"]; onChange: (next: Hero["species"], reset: boolean) => void }) {
  const other = otherHalfOf(value);
  const increases = other ? other.grants.flatMap((g) => (g.type === "trait_increase" ? [g.trait] : [])) : [];
  const problems = halfHumanProblems(value).filter((p) => p !== "Choose the other half");
  const { kept, left } = halfFeatures(value);
  const removable = other ? (SPECIES_FEATURES[other.id] ?? []).filter((f) => !left.some((l) => l.why !== "GM" && l.name === f.name.trim())) : [];

  return (
    <>
      <PickRows
        legend="Other half"
        noun="species"
        value={value.otherHalfId}
        onSelect={(id) => onChange({ id: value.id, otherHalfId: id }, true)}
        items={otherHalves().map((s) => ({ id: s.id, name: s.name, tags: grantTags(s.grants, true) }))}
      />
      {other && (
        <>
          <fieldset className="field-group">
            <legend>Move one trait increase</legend>
            <p className="field-hint">You take {other.name}’s increases. You may move one to any trait of your choice. Both can’t land on the same trait.</p>
            {increases.length > 0 && (
              <div className="field-row">
                <label className="field">
                  <span>Move</span>
                  <select value={value.redirect?.from ?? ""} onChange={(e) => onChange({ ...value, redirect: e.target.value ? { from: e.target.value as Trait, to: value.redirect?.to ?? (TRAITS.find((t) => t !== e.target.value) as Trait) } : undefined }, false)}>
                    <option value="">Keep them as they are</option>
                    {[...new Set(increases)].map((t) => <option key={t} value={t}>{TRAIT_NAMES[t]} ({t})</option>)}
                  </select>
                </label>
                {value.redirect && (
                  <label className="field">
                    <span>To</span>
                    <select value={value.redirect.to} onChange={(e) => onChange({ ...value, redirect: { from: value.redirect!.from, to: e.target.value as Trait } }, false)}>
                      {TRAITS.map((t) => <option key={t} value={t}>{TRAIT_NAMES[t]} ({t})</option>)}
                    </select>
                  </label>
                )}
              </div>
            )}
          </fieldset>
          <fieldset className="field-group">
            <legend>What you gain and lose</legend>
            <p className="field-hint">
              You gain Defiant{kept.length ? `, ${kept.map((f) => f.name.trim()).join(", ")}` : ""}.
              {left.length ? ` You lose ${left.map((l) => `${l.name} (${l.why === "GM" ? "removed by your GM" : l.why === "vision" ? "a vision type" : "from the shape of the body"})`).join(", ")}.` : ""}
            </p>
            <div className="field-row">
              <label className="field">
                <span>Feature your GM removes <span className="optional">(Optional)</span></span>
                <select value={value.removedFeature ?? ""} onChange={(e) => onChange({ ...value, removedFeature: e.target.value || undefined, ...(e.target.value ? {} : { removedNote: undefined }) }, false)}>
                  <option value="">None</option>
                  {removable.map((f) => <option key={featureSlug(f.name)} value={featureSlug(f.name)}>{f.name.trim()}</option>)}
                </select>
              </label>
              {value.removedFeature && (
                <label className="field">
                  <span>GM’s note</span>
                  <input type="text" maxLength={300} value={value.removedNote ?? ""} onChange={(e) => onChange({ ...value, removedNote: e.target.value || undefined }, false)} />
                </label>
              )}
            </div>
          </fieldset>
          {problems.length > 0 && <p className="field-error" role="alert">{problems.join(". ")}</p>}
        </>
      )}
    </>
  );
}
