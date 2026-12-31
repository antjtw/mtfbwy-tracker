"use client";

import { useCallback, useRef, useState } from "react";

/** Which once-per abilities and uses are spent, kept with the Hero and saved as you tick them */
export function usePlay(characterId: string, initial: Record<string, number>, readOnly = false) {
  const [used, setUsed] = useState(initial);
  const confirmed = useRef(initial); // the last counts the server confirmed: a failed save puts these back
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (body: object, optimistic: (u: Record<string, number>) => Record<string, number>): Promise<boolean> => {
      if (readOnly) return false;
      setUsed(optimistic(confirmed.current));
      setError(null);
      try {
        const res = await fetch(`/api/heroes/${characterId}/play`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (!res.ok) throw new Error("save failed");
        const data = (await res.json()) as { used: Record<string, number> };
        confirmed.current = data.used;
        setUsed(data.used);
        return true;
      } catch {
        setUsed(confirmed.current);
        setError("Couldn’t save that. Check your connection and try again.");
        return false;
      }
    },
    [characterId, readOnly],
  );

  const set = useCallback(
    (key: string, value: number, quiet = false) =>
      send({ key, value, ...(quiet ? { quiet: true } : {}) }, (u) => {
        const n = { ...u };
        if (value <= 0) delete n[key];
        else n[key] = value;
        return n;
      }),
    [send],
  );
  const rest = useCallback((r: "short" | "full") => send({ rest: r }, (u) => u), [send]);
  return { used, set, rest, error, readOnly };
}

export type Play = ReturnType<typeof usePlay>;
