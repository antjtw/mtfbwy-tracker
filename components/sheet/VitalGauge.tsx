"use client";

import { useEffect, useRef } from "react";
import { gapFor, gaugeSummary, gaugeView, LENGTH, OUTLINE, pieceCount, type PieceState, type VitalKind } from "@/lib/vitals";

/** The same outline, scaled to 0.842 around the centre, is the shape inside (Figma: Inside shape) */
const INSIDE = "translate(60 60) scale(.842) translate(-60 -60)";

/** Several pieces change together: the first starts at the far end and each next one 40ms after */
const STAGGER_MS = 40;

/**
 * Hit Points, armour or Willpower as one shape. Each piece of the outline is a slot: bright and thick is left, thin is marked, faint is locked.
 * Pieces are one outline drawn as dashes, so every piece is the same length whatever the shape (gauges spec section 3).
 * Not pressable: marking happens in the buttons under it. `preview` is the damage level being pointed at.
 */
export function VitalGauge({ kind, max, used, preview = 0, size = "large" }: { kind: VitalKind; max: number; used: number; preview?: number; size?: "large" | "mini" }) {
  const mini = size === "mini";
  const view = gaugeView(kind, max, used, mini ? 0 : preview);
  const pieces = pieceCount(kind, max);
  const gap = gapFor(kind, max, mini);

  // Which pieces changed since the last draw, so they can start 40ms apart from the far end
  const before = useRef<PieceState[] | null>(null);
  const prev = before.current;
  useEffect(() => {
    before.current = view.states;
  });
  const changed = prev ? view.states.map((s, i) => (prev[i] !== s ? i : -1)).filter((i) => i >= 0) : [];
  const marking = changed.length > 0 && prev ? view.states[changed[0]] === "marked" : false;
  const delay = (i: number) => {
    const at = changed.indexOf(i);
    if (at < 0) return undefined;
    return `${(marking ? changed.length - 1 - at : at) * STAGGER_MS}ms`;
  };

  const viewBox = mini ? "-3 -3 126 126" : "0 0 120 120";
  const dash = `${1 - gap} ${pieces - 1 + gap}`;

  return (
    <div className="vital-gauge" data-kind={kind} data-size={size} data-red={view.red || undefined} data-none={view.none || undefined} data-length={LENGTH[kind]}>
      <svg viewBox={viewBox} role="img" aria-label={gaugeSummary(kind, max, used)} focusable="false">
        <path className="vg-inside" d={OUTLINE[kind]} transform={INSIDE} />
        {view.none ? (
          <path className="vg-piece" data-state="locked" d={OUTLINE[kind]} />
        ) : (
          view.states.map((state, i) => (
            <path
              key={i}
              className="vg-piece"
              data-state={view.red ? (state === "locked" ? "locked" : "dead") : state}
              d={OUTLINE[kind]}
              pathLength={pieces}
              strokeDasharray={dash}
              strokeDashoffset={-(i + gap / 2)}
              style={{ transitionDelay: delay(i) }}
            />
          ))
        )}
        {view.previewCount > 0 &&
          view.states.slice(view.previewFrom, view.previewFrom + view.previewCount).map((_, k) => {
            const i = view.previewFrom + k;
            return <path key={`p${i}`} className="vg-preview" d={OUTLINE[kind]} pathLength={pieces} strokeDasharray={dash} strokeDashoffset={-(i + gap / 2)} />;
          })}
      </svg>
      <div className="vg-words" aria-hidden="true">
        {!mini && <span className="vg-name">{view.name}</span>}
        <span className="vg-number">{view.number}</span>
        {!mini && (
          <span className="vg-third" data-tone={view.thirdTone} data-bold={view.thirdBold || undefined}>
            {view.third}
          </span>
        )}
      </div>
    </div>
  );
}
