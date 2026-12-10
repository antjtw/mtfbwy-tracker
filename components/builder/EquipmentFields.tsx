"use client";

import { useMemo } from "react";
import { tierLabel, type ArmourItem, type WeaponItem } from "@/lib/hero/data/itemSource";
import type { CareerGear, EquipmentChoices } from "@/lib/hero/equipment";
import { type Option, RadioList } from "./fields";

export const NONE = "none";
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

const weaponOption = (w: WeaponItem): Option => ({
  id: w.id,
  label: w.name,
  hint: `${w.type} · ${w.damage} ${w.damageType} · ${w.trait} · ${w.distance}`,
  text: w.description,
  more: [w.burden, ...w.properties],
});

const armourOption = (a: ArmourItem): Option => ({
  id: a.id,
  label: a.name,
  hint: `${a.shield ? "Shield, adds " : "Armour "}${a.protection}${a.evasion ? ` · Evasion ${signed(a.evasion)}` : ""}`,
  text: a.description,
  more: a.effectiveAgainst.length ? [`Effective against ${a.effectiveAgainst.join(", ")}`] : undefined,
});

/** The sentence that says what the career allows and which tier is open */
export function equipmentLede(choices: EquipmentChoices, level: number) {
  const noKyber = !!choices.rule.weapon?.some((c) => c.except === "kyber") && !/kyber/i.test(choices.rule.text);
  return `Your career gives you a starter pack and a tool, and lets you choose: ${choices.rule.text.toLowerCase()}${noKyber ? ", but not kyber weapons" : ""}. You start at level ${level}, so you can take ${tierLabel(choices.tier)} gear${choices.tier > 0 ? " and below" : ""}. Anything better later comes from stores and the story.`;
}

/** What the career gives without a choice: pack, tool and fixed kit */
export function GearIncluded({ gear }: { gear: CareerGear }) {
  return (
    <section className="section" aria-labelledby="eq-incl">
      <h2 id="eq-incl" className="section-title">Included with your career</h2>
      <ul className="plain-list">
        {gear.pack && (
          <li>
            <strong>{gear.pack.name}</strong>: {gear.pack.items.map((i) => `${i.qty > 1 ? `${i.qty} ` : ""}${i.name.toLowerCase()}${i.note ? ` (${i.note})` : ""}`).join(", ")}. Comes with a {gear.pack.storage.name.toLowerCase()}, which adds {gear.pack.storage.capacity} inventory slots.
          </li>
        )}
        {gear.tool && <li><strong>{gear.tool.name}</strong>: {gear.tool.description}</li>}
        {gear.toolText && <li><strong>{gear.toolText}</strong></li>}
        {gear.kit.map((k) => <li key={k}>{k}</li>)}
      </ul>
    </section>
  );
}

/** The weapon and armour pickers for a career and tier. Controlled: the owner keeps the choice and saves it. */
export function EquipmentFields({ choices, weaponId, armourId, onWeapon, onArmour }: { choices: EquipmentChoices; weaponId: string; armourId: string; onWeapon: (id: string) => void; onArmour: (id: string) => void }) {
  const weaponOptions = useMemo<Option[]>(() => [{ id: NONE, label: "None yet" }, ...choices.weapons.map(weaponOption)], [choices.weapons]);
  const armourOptions = useMemo<Option[]>(() => [{ id: NONE, label: "None yet" }, ...choices.armour.map(armourOption)], [choices.armour]);
  const tierOf = (id: string) => {
    const t = [...choices.weapons, ...choices.armour].find((i) => i.id === id)?.tier;
    return t === undefined ? "" : tierLabel(t);
  };
  const locked = (n: number) => (n ? `${n} more open at a higher tier.` : "");
  const shieldNote = choices.rule.shield ? " A shield counts as armour for you: pick one or the other." : "";
  return (
    <>
      {choices.rule.weapon ? (
        <section className="section">
          <RadioList legend="Weapon" name="eq-weapon" options={weaponOptions} value={weaponId} onChange={onWeapon} filterable filterHint="Search weapons" grouped groupBy={(o) => (o.id === NONE ? "" : tierOf(o.id))} hint={`Goes into your primary weapon slot. ${locked(choices.lockedWeapons)}`.trim()} />
        </section>
      ) : (
        <p className="hint">This career doesn’t pick a weapon.</p>
      )}
      {choices.rule.armour ? (
        <section className="section">
          <RadioList legend="Armour" name="eq-armour" options={armourOptions} value={armourId} onChange={onArmour} grouped groupBy={(o) => (o.id === NONE ? "" : tierOf(o.id))} hint={`Sets your armour slots and changes your Evasion. ${locked(choices.lockedArmour)}${shieldNote}`.trim()} />
        </section>
      ) : (
        <p className="hint">This career doesn’t pick armour.</p>
      )}
    </>
  );
}
