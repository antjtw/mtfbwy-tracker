"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PageHeading } from "@/components/PageHeading";
import { tierLabel, type ArmourItem, type WeaponItem } from "@/lib/hero/data/itemSource";
import type { CareerGear, EquipmentChoices } from "@/lib/hero/equipment";
import type { Hero } from "@/lib/hero/types";
import { type Option, RadioList } from "./fields";

const NONE = "none";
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
  hint: `Armour ${a.protection}${a.evasion ? ` · Evasion ${signed(a.evasion)}` : ""}`,
  text: a.description,
  more: a.effectiveAgainst.length ? [`Effective against ${a.effectiveAgainst.join(", ")}`] : undefined,
});

/** Pick the weapon and armour a career allows, up to the Hero's tier. The career's pack, tool and kit come without a choice. */
export function EquipmentPicker({ characterId, characterName, level, choices, gear, equipment }: { characterId: string; characterName: string; level: number; choices: EquipmentChoices; gear: CareerGear; equipment: NonNullable<Hero["equipment"]> }) {
  const router = useRouter();
  const [weaponId, setWeaponId] = useState(equipment.weaponId ?? NONE);
  const [armourId, setArmourId] = useState(equipment.armourId ?? NONE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const weaponOptions = useMemo<Option[]>(() => [{ id: NONE, label: "None yet" }, ...choices.weapons.map(weaponOption)], [choices.weapons]);
  const armourOptions = useMemo<Option[]>(() => [{ id: NONE, label: "None yet" }, ...choices.armour.map(armourOption)], [choices.armour]);
  const tierOf = (id: string) => {
    const t = [...choices.weapons, ...choices.armour].find((i) => i.id === id)?.tier;
    return t === undefined ? "" : tierLabel(t);
  };
  const noKyber = !!choices.rule.weapon?.some((c) => c.except === "kyber") && !/kyber/i.test(choices.rule.text);
  const canWeapon = !!choices.rule.weapon;
  const canArmour = !!choices.rule.armour;

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/heroes/${characterId}/equipment`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ equipment: { weaponId: weaponId === NONE ? undefined : weaponId, armourId: armourId === NONE ? undefined : armourId } }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) setError(data.message ?? "Couldn’t save that. Try again in a moment.");
      else {
        setSaved(true);
        router.refresh();
      }
    } catch {
      setError("Couldn’t reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  const locked = (n: number) => (n ? `${n} more open at a higher tier.` : "");

  return (
    <>
      <PageHeading title="Select equipment" eyebrow={characterName}>
        <p className="lede">Your career gives you a starter pack and a tool, and lets you choose: {choices.rule.text.toLowerCase()}{noKyber ? ", but not kyber weapons" : ""}. You’re level {level}, so you can take {tierLabel(choices.tier)} gear{choices.tier > 0 ? " and below" : ""}. Level up and more opens.</p>
      </PageHeading>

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

      {canWeapon ? (
        <section className="section">
          <RadioList legend="Weapon" name="eq-weapon" options={weaponOptions} value={weaponId} onChange={setWeaponId} filterable filterHint="Search weapons" grouped groupBy={(o) => (o.id === NONE ? "" : tierOf(o.id))} hint={`Goes into your primary weapon slot. ${locked(choices.lockedWeapons)}`.trim()} />
        </section>
      ) : (
        <p className="hint">This career doesn’t pick a weapon.</p>
      )}

      {canArmour ? (
        <section className="section">
          <RadioList legend="Armour" name="eq-armour" options={armourOptions} value={armourId} onChange={setArmourId} grouped groupBy={(o) => (o.id === NONE ? "" : tierOf(o.id))} hint={`Sets your armour slots and changes your Evasion. ${locked(choices.lockedArmour)}`.trim()} />
        </section>
      ) : (
        <p className="hint">This career doesn’t pick armour.</p>
      )}

      {error && <p className="err-text" role="alert">{error}</p>}
      {saved && <p className="note" role="status">Saved. Your weapon is in the primary slot and your armour is counted. <Link className="standalone" href={`/c/${characterId}`}>See your sheet</Link></p>}
      <p className="section eq-actions">
        <button type="button" className="btn primary" onClick={save} disabled={busy || (!canWeapon && !canArmour)}>{busy ? "Saving…" : "Save equipment"}</button>
        <Link className="standalone" href={`/c/${characterId}`}>Back to the sheet</Link>
      </p>
    </>
  );
}
