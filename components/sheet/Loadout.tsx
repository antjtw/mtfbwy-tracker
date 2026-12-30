"use client";

import { useState, type ReactNode } from "react";
import { loadoutCard } from "@/lib/hero/loadoutCard";
import { attackModifier, parseDamage } from "@/lib/hero/playData";
import { weaponLevel } from "@/lib/hero/weaponLevel";
import { TIER_LABEL } from "./SkillTier";
import { TRAITS, TRAIT_NAMES, type Trait, type Weapon } from "@/lib/hero/types";
import type { RollAsk } from "./StatsTab";
import { sign } from "./parts";

/**
 * The loadout cards that open Abilities, Moves: Unarmed attack, Primary weapon, Secondary weapon, as divider-separated rows with no
 * card fill. Each reads slot label, item name, an optional description, the weapon's tags, then Roll to hit and Roll damage. Each
 * slot can still be edited, from the link on the label line.
 */
export function Loadout({ weapons, traits, proficiencyBonus, onChange, onRoll, changeSlot, children }: { bare?: boolean; weapons: Weapon[]; traits: Record<Trait, number>; proficiencyBonus: number; onChange: (next: Weapon[]) => void; onRoll: (ask: RollAsk) => void; /** Opens the list of carried weapons for a slot. The unarmed attack can't be swapped, so it has no Change link. */ changeSlot?: (slot: number) => void; /** More cards after the weapons (armour and shield) */ children?: ReactNode }) {
  const [editing, setEditing] = useState<number | null>(null);

  const update = (i: number, w: Weapon) => onChange(weapons.map((x, j) => (j === i ? w : x)));

  return (
    <ul className="cs-lo" aria-label="Load out">
      {weapons.map((w, i) => {
        // The unarmed attack names the ability that improves it (kept in the weapon's note), rather than listing it as a tag
        const card = loadoutCard(i === 0 ? { ...w, note: undefined } : w, i);
        if (i === 0 && w.note) card.description = `Improved by ${w.note}.`;
        const atk = attackModifier(w, traits, proficiencyBonus);
        const dmg = parseDamage(w.damage);
        const name = card.name || card.slot;
        const flat = dmg?.flat ?? 0;
        return (
          <li key={w.id} className="cs-lo-card">
            <div className="cs-lo-head">
              <div className="cs-lo-label">
                <p className="cs-lo-slot">{card.slot}</p>
                {changeSlot && i > 0 && <button type="button" className="link-action cs-lo-edit" onClick={() => changeSlot(i)}>Change<span className="sr-only"> {card.slot}</span></button>}
              </div>
              <button type="button" className="link-action cs-lo-edit" aria-expanded={editing === i} onClick={() => setEditing(editing === i ? null : i)}>
                {editing === i ? "Done" : "Edit"}<span className="sr-only"> {card.slot}</span>
              </button>
            </div>
            <h4 className={`cs-lo-name${card.name ? "" : " muted"}`}>{card.name || "Nothing equipped"}</h4>
            {card.description && <p className="cs-lo-desc">{card.description}</p>}
            {card.tags.length > 0 && (
              <ul className="cs-lo-tags" aria-label={`${name} details`}>
                {card.tags.map((t, k) => <li key={`${t}-${k}`} className="cs-lo-tag">{t}</li>)}
              </ul>
            )}
            {!card.empty && (
              <div className="cs-lo-actions">
                <button type="button" className="cs-lo-btn" aria-label={`Roll ${name} to hit, ${sign(atk)}`} onClick={() => onRoll({ kind: "attack", label: `${name} attack`, modifier: atk })}>Roll to hit</button>
                {dmg && (
                  <button type="button" className="cs-lo-btn ghost" aria-label={`Roll ${name} damage, ${w.damage}`} onClick={() => onRoll({ kind: "die", label: `${name} damage`, modifier: flat, dice: dmg.dice })}>Roll damage</button>
                )}
              </div>
            )}
            {editing === i && <WeaponForm w={w} slot={card.slot} onChange={(next) => update(i, next)} />}
          </li>
        );
      })}
      {children}
    </ul>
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
      <div className="field">
        <label htmlFor={`${w.id}-level`}>Proficiency</label>
        <p className="hint" id={`${w.id}-level-hint`}>Adds to your roll to hit, not to damage.</p>
        <select id={`${w.id}-level`} aria-describedby={`${w.id}-level-hint`} value={weaponLevel(w)} onChange={(e) => { const level = Number(e.target.value) as 0 | 1 | 2 | 3; onChange({ ...w, level, proficient: level >= 2 }); }}>
          {TIER_LABEL.slice(0, 4).map((l, i) => <option key={l} value={i}>{l}</option>)}
        </select>
      </div>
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
