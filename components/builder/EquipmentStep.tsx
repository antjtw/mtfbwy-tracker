"use client";

import { careerGear, equipmentChoices, startingTier } from "@/lib/hero/equipment";
import type { Hero } from "@/lib/hero/types";
import { EquipmentFields, equipmentLede, GearIncluded, NONE } from "./EquipmentFields";

/** The equipment step of the builder: what the career brings, then a weapon and armour up to the starting tier. Optional. */
export function EquipmentStep({ hero, onChange }: { hero: Hero; onChange: (next: NonNullable<Hero["equipment"]>) => void }) {
  const choices = hero.career.id ? equipmentChoices(hero.career.id, startingTier(hero)) : null;
  if (!choices) return <p className="note">Choose a career first. Your career decides your starter pack and what you can pick.</p>;
  const eq = hero.equipment ?? {};
  const set = (key: "weaponId" | "armourId", id: string) => {
    const next = { ...eq };
    if (id === NONE) delete next[key];
    else next[key] = id;
    onChange(next);
  };
  return (
    <>
      <p className="hint">{equipmentLede(choices, hero.startingLevel)}</p>
      <GearIncluded gear={careerGear(hero.career.id)} />
      <EquipmentFields choices={choices} weaponId={eq.weaponId ?? NONE} armourId={eq.armourId ?? NONE} onWeapon={(id) => set("weaponId", id)} onArmour={(id) => set("armourId", id)} />
    </>
  );
}
