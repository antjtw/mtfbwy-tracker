"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, AdventureState } from "@/lib/groups/adventureState";

/**
 * What the whole table shares in an adventure (Focus, Countdowns, a rest vote, ammunition tracking). Polled every few seconds so each sheet
 * sees what the others did. `state` stays null without an adventure, or when the account is not in it; the sheet then keeps its own solo version.
 */
export function useSharedState(adventureId: string | undefined, intervalMs = 3000) {
  const [state, setState] = useState<AdventureState | null>(null);
  const [gm, setGm] = useState(false);
  const [me, setMe] = useState("");
  const [electorate, setElectorate] = useState(1);
  const [roster, setRoster] = useState<{ id: string; name: string }[]>([]);
  const busy = useRef(0);
  const sent = useRef(0); // counts changes, so a poll that started before one is thrown away
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  /** The table turned this account away: the sheet keeps its own count instead */
  const [refused, setRefused] = useState(false);

  const load = useCallback(async () => {
    if (!adventureId || busy.current > 0) return;
    const at = sent.current;
    try {
      const res = await fetch(`/api/adventures/${adventureId}/state`, { cache: "no-store" });
      if (res.status === 401 || res.status === 403) setRefused(true);
      if (!res.ok) return;
      const data = (await res.json()) as { state: AdventureState; gm: boolean; me: string; electorate: number; roster: { id: string; name: string }[] };
      if (at !== sent.current) return;
      setState(data.state);
      setGm(data.gm);
      setMe(data.me);
      setElectorate(data.electorate);
      setRoster(data.roster ?? []);
    } catch {
      /* a missed poll is fine */
    }
  }, [adventureId]);

  useEffect(() => {
    if (!adventureId) return;
    void load();
    const t = setInterval(() => { if (document.visibilityState === "visible") void load(); }, intervalMs);
    return () => clearInterval(t);
  }, [adventureId, intervalMs, load]);

  /** Sends one change, in order. Resolves with the lines for what happened automatically, or null when it was refused. */
  const send = useCallback((action: Action): Promise<string[] | null> => {
    if (!adventureId) return Promise.resolve(null);
    busy.current++;
    sent.current++;
    const run = queue.current.then(async () => {
      try {
        const res = await fetch(`/api/adventures/${adventureId}/state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
        if (!res.ok) return null;
        const data = (await res.json()) as { state: AdventureState; notes: string[] };
        setState(data.state);
        return data.notes;
      } catch {
        return null;
      } finally {
        busy.current--;
      }
    });
    queue.current = run;
    return run;
  }, [adventureId]);

  return { state, gm, me, electorate, roster, refused, send, reload: load };
}
export type Shared = ReturnType<typeof useSharedState>;
