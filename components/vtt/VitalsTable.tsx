"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Vitals } from "@/lib/groups/dashboard";

type Field = "hp_used" | "wp_used" | "ar_used";
const COLUMNS: { key: "hp" | "wp" | "ar"; field: Field; label: string }[] = [
  { key: "hp", field: "hp_used", label: "Hit points" },
  { key: "wp", field: "wp_used", label: "Willpower" },
  { key: "ar", field: "ar_used", label: "Armour" },
];

/** A snapshot of each active Hero's slots. The Games Master can mark them for a player who is absent or when something went unaccounted for. */
export function VitalsTable({ adventureId, heroes }: { adventureId: string; heroes: Vitals[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function mark(heroId: string, field: Field, value: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/adventures/${adventureId}/vitals`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ heroId, field, value }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError("That did not save. Try again.");
    router.refresh();
  }

  if (heroes.length === 0) return <p className="hint">No active Heroes in this adventure yet.</p>;
  return (
    <>
      {error ? <p className="error" role="alert">{error}</p> : null}
      <ul className="vitals">
        {heroes.map((h) => (
          <li key={h.heroId} className="vitals-row">
            <p className="vitals-name">{h.name}</p>
            <div className="vitals-cols">
              {COLUMNS.map((c) => {
                const s = h[c.key];
                if (c.key === "ar" && s.max === 0) return null;
                const left = s.max - s.used;
                return (
                  <div key={c.key} className="vitals-col">
                    <p className="vitals-label">{c.label}</p>
                    <p className="vitals-left" aria-label={`${c.label}: ${left} of ${s.max} left`}>{left}<span className="vitals-max"> / {s.max}</span></p>
                    <div className="vitals-btns">
                      <button type="button" className="btn quiet" disabled={busy || s.used >= s.max} onClick={() => mark(h.heroId, c.field, s.used + 1)} aria-label={`Mark one ${c.label.toLowerCase()} slot used for ${h.name}`}>Mark used</button>
                      <button type="button" className="btn quiet" disabled={busy || s.used <= 0} onClick={() => mark(h.heroId, c.field, s.used - 1)} aria-label={`Restore one ${c.label.toLowerCase()} slot for ${h.name}`}>Restore</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
