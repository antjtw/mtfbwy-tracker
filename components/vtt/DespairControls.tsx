"use client";

import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { CHIP_FILL, CHIP_TEXT, clampDespair, usePolledDespair } from "@/components/Despair";
import { MAX_DESPAIR } from "@/lib/types";

/** The Games Master's Despair controls: nudge it up or down, or set it outright. Every change is saved and kept in the history. */
export function DespairControls({ initial, adventureId }: { initial: Record<string, number>; adventureId: string }) {
  const router = useRouter();
  const { values } = usePolledDespair(initial);
  const value = clampDespair(values[adventureId] ?? 0);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(next: number) {
    if (busy || next < 0 || next > MAX_DESPAIR) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/despair", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adventure: adventureId, value: next }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError("That did not save. Try again.");
    setTyped("");
    router.refresh();
  }

  const typedNumber = typed.trim() === "" ? null : Number(typed);
  const typedValid = typedNumber !== null && Number.isInteger(typedNumber) && typedNumber >= 0 && typedNumber <= MAX_DESPAIR;
  return (
    <div className="dash-despair" role="group" aria-label="GM Despair">
      <p className="despair-pill dash-despair-pill" style={{ "--chip-bg": CHIP_FILL[value], "--chip-text": CHIP_TEXT[value] } as CSSProperties}>
        <span aria-hidden="true">GM Despair</span>
        <strong aria-hidden="true">{value}</strong>
        <span className="sr-only" role="status">{`GM despair ${value} of ${MAX_DESPAIR}`}</span>
      </p>
      <button type="button" className="btn quiet" disabled={busy || value <= 0} onClick={() => save(value - 1)}>Lower<span className="sr-only"> Despair by 1</span></button>
      <button type="button" className="btn quiet" disabled={busy || value >= MAX_DESPAIR} onClick={() => save(value + 1)}>Raise<span className="sr-only"> Despair by 1</span></button>
      <details className="dash-despair-set">
        <summary>Set it to a number</summary>
        <form className="dash-despair-row" onSubmit={(e) => { e.preventDefault(); if (typedValid) void save(typedNumber); }}>
          <label className="dash-label" htmlFor="despair-set">Despair</label>
          <input id="despair-set" className="dash-input" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} aria-describedby="despair-set-hint" />
          <button type="submit" className="btn quiet" disabled={busy || !typedValid}>Set</button>
        </form>
        <p id="despair-set-hint" className="hint">A whole number from 0 to {MAX_DESPAIR}. Use it to correct an error or when a player rolls by hand.</p>
      </details>
      {error ? <p className="error" role="alert">{error}</p> : null}
    </div>
  );
}
