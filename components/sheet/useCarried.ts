"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Sheet } from "@/lib/hero/sheet";
import type { InventoryItem } from "@/lib/hero/types";

export type Worn = { id: string; fixed: boolean } | null;
export type WornShield = { id: string } | null;

/**
 * What the Hero carries and wears, kept in one place so the Loadout and Inventory tabs always agree. Armour and a shield are worn
 * together. Wearing something saves the new inventory and the new armour or shield in one request, so a failed save changes nothing.
 */
export function useCarried({ characterId, sheet, save }: { characterId: string; sheet: Sheet; save: (b: Record<string, unknown>) => void }) {
  const router = useRouter();
  const [items, setItems] = useState<InventoryItem[]>(sheet.inventory);
  const [worn, setWorn] = useState<Worn>(sheet.armour ? { id: sheet.armour.id, fixed: sheet.armour.fixed } : null);
  const [wornShield, setWornShield] = useState<WornShield>(sheet.shield ? { id: sheet.shield.id } : null);

  const commit = (next: InventoryItem[]) => {
    setItems(next);
    save({ inventory: next });
  };
  const sendWorn = async (change: { armourId?: string; shieldId?: string }, nextItems: InventoryItem[]) => {
    const res = await fetch(`/api/heroes/${characterId}/sheet`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...change, inventory: nextItems }) });
    if (!res.ok) return false;
    setItems(nextItems);
    if ("armourId" in change) setWorn(change.armourId ? { id: change.armourId, fixed: false } : null);
    if ("shieldId" in change) setWornShield(change.shieldId ? { id: change.shieldId } : null);
    router.refresh();
    return true;
  };
  return { items, setItems, worn, wornShield, commit, sendWorn, save };
}
export type Carried = ReturnType<typeof useCarried>;
