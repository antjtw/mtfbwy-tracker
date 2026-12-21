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

  const load = useCallback(async () => {
    if (!adventureId || busy.current > 0) return;
    try {
      const res = await fetch(`/api/adventures/${adventureId}/state`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { state: AdventureState; gm: boolean; me: string; electorate: number; roster: { id: string; name: string }[] };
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

  /** Sends one change. Resolves with the lines for what happened automatically, or null when it was refused. */
  const send = useCallback(async (action: Action): Promise<string[] | null> => {
    if (!adventureId) return null;
    busy.current++;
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
  }, [adventureId]);

  return { state, gm, me, electorate, roster, send, reload: load };
}
export type Shared = ReturnType<typeof useSharedState>;
