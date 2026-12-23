"use client";

import { useState } from "react";
import { loadoutCard } from "@/lib/hero/loadoutCard";
import { attackModifier, parseDamage } from "@/lib/hero/playData";
import { TRAITS, TRAIT_NAMES, type Trait, type Weapon } from "@/lib/hero/types";
import type { RollAsk } from "./StatsTab";
import { sign } from "./parts";
import { ammoKey, reloadOf } from "@/lib/hero/ammo";
import { useActionLock } from "./actionLock";
import { addDice, furyApplies, isMelee } from "@/lib/hero/furyDamage";

/**
 * The loadout cards that open Abilities, Moves: Unarmed attack, Primary weapon, Secondary weapon, as divider-separated rows with no
 * card fill. Each reads slot label, item name, an optional description, the weapon's tags, then Roll to hit and Roll damage. Each
 * slot can still be edited, from the link on the label line.
 */
export function Loadout({ weapons, traits, proficiencyBonus, onChange, onRoll, ammo, onReload, fury, attackBonus = 0 }: { /** Added to every attack roll: a stance that gives +2 attack */ attackBonus?: number; /** Fury damage while the Hero is in Fury, and the riders they hold */ fury?: { damage: number; riders: string[]; bonuses?: { source: string; dice: string; scope?: string }[] }; bare?: boolean; /** Shots marked, by `ammo:<weapon id>` */ ammo?: Record<string, number>; /** Reload manoeuvre: clears the marked shots on this weapon */ onReload?: (weaponId: string, name: string, marked: number) => void; weapons: Weapon[]; traits: Record<Trait, number>; proficiencyBonus: number; onChange: (next: Weapon[]) => void; onRoll: (ask: RollAsk) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  // An attack is an action: off while the GM has the Focus
  const lock = useActionLock();

  const update = (i: number, w: Weapon) => onChange(weapons.map((x, j) => (j === i ? w : x)));

  return (
    <ul className="cs-lo" aria-label="Load out">
      {weapons.map((w, i) => {
        const card = loadoutCard(w, i);
        const atk = attackModifier(w, traits, proficiencyBonus) + attackBonus;
        const dmg = parseDamage(w.damage);
        const name = card.name || card.slot;
        const flat = dmg?.flat ?? 0;
        const shots = ammo ? reloadOf(card.tags) : 0;
        const marked = Math.min(shots, ammo?.[ammoKey(w.id)] ?? 0);
        const empty = shots > 0 && marked >= shots;
        return (
          <li key={w.id} className="cs-lo-card">
            <div className="cs-lo-head">
              <p className="cs-lo-slot">{card.slot}</p>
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
            {shots > 0 && (
              <div className="cs-ammo" role="img" aria-label={`${name}: ${shots - marked} of ${shots} shots left`}>
                {Array.from({ length: shots }, (_, k) => <span key={k} className="cs-shot" data-marked={k < marked || undefined} />)}
              </div>
            )}
            {!card.empty && (
              <div className="cs-lo-actions">
                {empty ? (
                  <button type="button" className="cs-lo-btn" onClick={() => onReload?.(w.id, name, marked)} disabled={!onReload || !!lock} title={lock ?? undefined}>Reload (manoeuvre)</button>
                ) : (
                  <button type="button" className="cs-lo-btn" aria-label={`Roll ${name} to hit, ${sign(atk)}${lock ? `. ${lock}` : ""}`} disabled={!!lock} title={lock ?? undefined} onClick={() => onRoll({ kind: "attack", label: `${name} attack`, modifier: atk, ...(shots > 0 ? { ref: ammoKey(w.id) } : {}) })}>Roll to hit</button>
                )}
                {shots > 0 && !empty && marked > 0 && onReload && <button type="button" className="cs-lo-btn ghost" onClick={() => onReload(w.id, name, marked)}>Reload</button>}
                {dmg && (
                  <button type="button" className="cs-lo-btn ghost" aria-label={`Roll ${name} damage, ${w.damage}`} onClick={() => {
                    const extra = fury && furyApplies(w, i) ? fury.damage : 0;
                    const bonus = (fury?.bonuses ?? []).filter((b) => !b.scope || !/melee/i.test(b.scope) || isMelee(w, i));
                    const dice = bonus.reduce((d, b) => addDice(d, b.dice), dmg.dice);
                    onRoll({ kind: "die", label: `${name} damage`, modifier: flat + extra, dice, ...(extra ? { note: [`${w.damage} + ${extra} Fury${bonus.map((b) => ` + ${b.dice} ${b.source}`).join("")}`, ...fury!.riders] } : fury ? { note: [`Fury damage does not add to ${name}: it only adds to standard and advanced physical weapons, and unarmed and natural attacks.`] } : {}) });
                  }}>Roll damage</button>
                )}
              </div>
            )}
            {editing === i && <WeaponForm w={w} slot={card.slot} onChange={(next) => update(i, next)} />}
          </li>
        );
      })}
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
