"use client";

import { DespairChip, DespairEditor, usePolledDespair } from "@/components/Despair";

/**
 * The adventure's shared Despair pool. Every Hero in the adventure feeds it from their rolls, and the Games Master of the adventure can
 * set it. It is kept in step by polling, so a roll on a player's sheet shows here within a couple of seconds.
 */
export function AdventureDespair({ initial, adventureId, title, canEdit, frozen }: { initial: Record<string, number>; adventureId: string; title: string; canEdit: boolean; frozen: boolean }) {
  const { values, set } = usePolledDespair(initial);
  const value = values[adventureId] ?? 0;
  return (
    <div className="adventure-despair">
      {canEdit ? <DespairEditor value={value} adventure={title} onChange={(n) => set(adventureId, n)} /> : <DespairChip value={value} adventure={title} />}
      {frozen && <p className="group-note">This adventure is parked, so rolls no longer change its Despair.</p>}
    </div>
  );
}
