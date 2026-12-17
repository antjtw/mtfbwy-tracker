"use client";

import type { CSSProperties } from "react";
import { CHIP_FILL, CHIP_TEXT, clampDespair, usePolledDespair } from "@/components/Despair";
import { MAX_DESPAIR } from "@/lib/types";

/**
 * The adventure's shared Despair, as in the Figma "GM Despair" pill: the same for everyone, the Games Master included. Every Hero in the
 * adventure feeds it from their rolls, and it is kept in step by polling. The Games Master's own controls will live on a separate view.
 */
export function AdventureDespair({ initial, adventureId, title }: { initial: Record<string, number>; adventureId: string; title: string }) {
  const { values } = usePolledDespair(initial);
  const v = clampDespair(values[adventureId] ?? 0);
  return (
    <p className="despair-pill" style={{ "--chip-bg": CHIP_FILL[v], "--chip-text": CHIP_TEXT[v] } as CSSProperties}>
      <span aria-hidden="true">GM Despair</span>
      <strong aria-hidden="true">{v}</strong>
      <span className="sr-only" role="status">{`GM despair for ${title}: ${v} of ${MAX_DESPAIR}`}</span>
    </p>
  );
}
