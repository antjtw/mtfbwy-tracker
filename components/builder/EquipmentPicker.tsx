"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeading } from "@/components/PageHeading";
import type { CareerGear, EquipmentChoices } from "@/lib/hero/equipment";
import type { Hero } from "@/lib/hero/types";
import { EquipmentFields, equipmentLede, GearIncluded, NONE } from "./EquipmentFields";

/** The equipment page for a Hero that exists: pick a weapon and armour, then save them to the sheet */
export function EquipmentPicker({ characterId, characterName, level, choices, gear, equipment }: { characterId: string; characterName: string; level: number; choices: EquipmentChoices; gear: CareerGear; equipment: NonNullable<Hero["equipment"]> }) {
  const router = useRouter();
  const [weaponId, setWeaponId] = useState(equipment.weaponId ?? NONE);
  const [armourId, setArmourId] = useState(equipment.armourId ?? NONE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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

  const canAny = !!choices.rule.weapon || !!choices.rule.armour;
  return (
    <>
      <PageHeading title="Select equipment" eyebrow={characterName}>
        <p className="lede">{equipmentLede(choices, level)}</p>
      </PageHeading>
      <GearIncluded gear={gear} />
      <EquipmentFields choices={choices} weaponId={weaponId} armourId={armourId} onWeapon={setWeaponId} onArmour={setArmourId} />
      {error && <p className="err-text" role="alert">{error}</p>}
      {saved && <p className="note" role="status">Saved. Your weapon is in the primary slot and your armour is counted. <Link className="standalone" href={`/c/${characterId}`}>See your sheet</Link></p>}
      <p className="section eq-actions">
        <button type="button" className="btn primary" onClick={save} disabled={busy || !canAny}>{busy ? "Saving…" : "Save equipment"}</button>
        <Link className="standalone" href={`/c/${characterId}`}>Back to the sheet</Link>
      </p>
    </>
  );
}
