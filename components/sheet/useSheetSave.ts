"use client";

import { useCallback, useRef, useState } from "react";

/** Saves the parts of the sheet a player writes (weapons, items, credits, notes) as they change */
export function useSheetSave(characterId: string, readOnly = false) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const save = useCallback(
    (body: Record<string, unknown>) => {
      if (readOnly) return;
      // One at a time, in order, so a quick second change can't be overtaken by the first
      queue.current = queue.current.then(async () => {
        setSaving(true);
        setError(null);
        try {
          const res = await fetch(`/api/heroes/${characterId}/sheet`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
          if (!res.ok) throw new Error("save failed");
        } catch {
          setError("Couldn’t save that. Check your connection and try again.");
        } finally {
          setSaving(false);
        }
      });
    },
    [characterId, readOnly],
  );
  return { save, error, saving };
}
