"use client";

import { useCallback, useRef, useState } from "react";
import { queueSave } from "./saveQueue";

type Used = Record<string, number>;
type Change = (u: Used) => Used;

/** Which once-per abilities and uses are spent, kept with the Hero and saved as you tick them */
export function usePlay(characterId: string, initial: Record<string, number>, readOnly = false) {
  const [used, setUsed] = useState(initial);
  const confirmed = useRef(initial); // the last counts the server confirmed
  const pending = useRef<Change[]>([]); // changes shown but not yet confirmed, oldest first
  const now = useRef(initial);
  const [error, setError] = useState<string | null>(null);

  /** What the sheet shows: the confirmed counts with every waiting change on top, so a failed save takes back only its own */
  const show = useCallback(() => {
    now.current = pending.current.reduce((u, change) => change(u), confirmed.current);
    setUsed(now.current);
  }, []);

  const send = useCallback(
    async (body: object, change: Change): Promise<boolean> => {
      if (readOnly) return false;
      pending.current.push(change);
      show();
      setError(null);
      return queueSave(characterId, async () => {
        let ok = false;
        try {
          const res = await fetch(`/api/heroes/${characterId}/play`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
          if (!res.ok) throw new Error("save failed");
          confirmed.current = ((await res.json()) as { used: Used }).used;
          ok = true;
        } catch {
          setError("Couldn’t save that. Check your connection and try again.");
        }
        pending.current.splice(pending.current.indexOf(change), 1);
        show();
        return ok;
      });
    },
    [characterId, readOnly, show],
  );

  const set = useCallback(
    (key: string, value: number) =>
      send({ key, value }, (u) => {
        const n = { ...u };
        if (value <= 0) delete n[key];
        else n[key] = value;
        return n;
      }),
    [send],
  );
  const rest = useCallback((r: "short" | "full") => send({ rest: r }, (u) => u), [send]);
  /** The count as it stands right now, for an Undo pressed long after the line was posted */
  const get = useCallback((key: string) => now.current[key] ?? 0, []);
  return { used, set, get, rest, error, readOnly, saving: pending.current.length > 0 };
}

export type Play = ReturnType<typeof usePlay>;
