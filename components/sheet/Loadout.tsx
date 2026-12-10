"use client";

import { useState } from "react";
import { attackModifier, LOADOUT_SLOTS, parseDamage } from "@/lib/hero/playData";
import { TRAITS, TRAIT_NAMES, type Trait, type Weapon } from "@/lib/hero/types";
import type { RollAsk } from "./StatsTab";
import { Panel, Rollable, sign } from "./parts";

/** Weapons: press the attack to roll it, press the damage to roll that. Each slot can be edited. */
export function Loadout({ weapons, traits, proficiencyBonus, onChange, onRoll, bare }: { bare?: boolean; weapons: Weapon[]; traits: Record<Trait, number>; proficiencyBonus: number; onChange: (next: Weapon[]) => void; onRoll: (ask: RollAsk) => void }) {
  const [editing, setEditing] = useState<number | null>(null);

  const update = (i: number, w: Weapon) => onChange(weapons.map((x, j) => (j === i ? w : x)));

  const Wrap = ({ children }: { children: React.ReactNode }) => (bare ? <div className="cs-loadout-bare">{children}</div> : <Panel title="Load out" id="cs-loadout">{children}</Panel>);
  return (
    <Wrap>
      <ul className="cs-loadout">
        {weapons.map((w, i) => {
          const slot = LOADOUT_SLOTS[i];
          const atk = attackModifier(w, traits, proficiencyBonus);
          const dmg = parseDamage(w.damage);
          const name = w.name || slot;
          const flat = dmg?.flat ?? 0;
          const hasDice = !!dmg && Object.keys(dmg.dice).length > 0;
          return (
            <li key={w.id} className="cs-weapon">
              <div className="cs-weapon-head">
                <p className="cs-weapon-name">{w.name || <span className="muted">{slot}</span>}</p>
                {w.kind && <p className="cs-weapon-kind">{w.kind}</p>}
                {w.note && <p className="cs-weapon-kind">{w.note}</p>}
              </div>
              <div className="cs-weapon-rolls">
                <Rollable value={sign(atk)} label={`Roll ${name} attack, ${sign(atk)}`} onRoll={() => onRoll({ kind: "attack", label: `${name} attack`, modifier: atk })} />
                {dmg ? (
                  hasDice ? (
                    <Rollable tone="damage" value={w.damage.replace(/\s+/g, "")} label={`Roll ${name} damage, ${w.damage}`} onRoll={() => onRoll({ kind: "die", label: `${name} damage`, modifier: flat, dice: dmg.dice })} />
                  ) : (
                    <span className="cs-value" title="Flat damage">{flat}</span>
                  )
                ) : (
                  <span className="cs-weapon-none">No damage set</span>
                )}
              </div>
              <p className="cs-weapon-slot">{slot}</p>
              <button type="button" className="link-action cs-weapon-edit" aria-expanded={editing === i} onClick={() => setEditing(editing === i ? null : i)}>
                {editing === i ? "Done" : "Edit"}<span className="sr-only"> {slot}</span>
              </button>
              {editing === i && <WeaponForm w={w} slot={slot} onChange={(next) => update(i, next)} />}
            </li>
          );
        })}
      </ul>
    </Wrap>
  );
}

function WeaponForm({ w, slot, onChange }: { w: Weapon; slot: string; onChange: (w: Weapon) => void }) {
  const [damage, setDamage] = useState(w.damage);
  const bad = damage.trim() !== "" && !parseDamage(damage);
  return (
    <div className="cs-weapon-form stack">
      <div className="field">
        <label htmlFor={`${w.id}-name`}>Name</label>
        <input id={`${w.id}-name`} defaultValue={w.name} maxLength={60} onBlur={(e) => onChange({ ...w, name: e.target.value.trim() })} />
      </div>
      <div className="field">
        <label htmlFor={`${w.id}-kind`}>Range and type</label>
        <input id={`${w.id}-kind`} defaultValue={w.kind} maxLength={60} placeholder="Close, PHY" onBlur={(e) => onChange({ ...w, kind: e.target.value.trim() })} />
      </div>
      <div className="field">
        <label htmlFor={`${w.id}-trait`}>Attacks with</label>
        <select id={`${w.id}-trait`} value={w.trait} onChange={(e) => onChange({ ...w, trait: e.target.value as Trait })}>
          {TRAITS.map((t) => <option key={t} value={t}>{TRAIT_NAMES[t]} ({t})</option>)}
        </select>
      </div>
      <label className="switch">
        <input type="checkbox" role="switch" checked={w.proficient} onChange={(e) => onChange({ ...w, proficient: e.target.checked })} />
        <span>Proficient (adds your proficiency bonus)</span>
      </label>
      <div className={`field ${bad ? "error" : ""}`}>
        <label htmlFor={`${w.id}-dmg`}>Damage</label>
        <p className="hint">Dice and a flat bonus, for example 1d6+1 or 2d6. A plain number is flat damage.</p>
        <input
          id={`${w.id}-dmg`}
          value={damage}
          maxLength={40}
          placeholder="1d6+1"
          onChange={(e) => setDamage(e.target.value)}
          onBlur={() => {
            if (!bad) onChange({ ...w, damage: damage.trim() });
          }}
          aria-invalid={bad ? true : undefined}
        />
        {bad && <div className="err">Use dice like 1d6, with an optional bonus, for example 1d6+1</div>}
      </div>
      <p className="hint">{slot}</p>
    </div>
  );
}
