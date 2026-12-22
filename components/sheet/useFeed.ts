"use client";

import { useCallback, useRef, useState } from "react";

export interface FeedLine {
  id: number;
  text: string;
  /** Puts back what this line changed; resolving false keeps the line, to try again. A line without one cannot be undone. */
  undo?: () => unknown;
}

/**
 * The sheet's own feed: every automatic change (Willpower marked, a use spent, a state switched on or off) posts a line here,
 * and the latest few can be undone. Lines live only while the sheet is open.
 */
export function useFeed(limit = 4) {
  const [lines, setLines] = useState<FeedLine[]>([]);
  const next = useRef(1);
  const all = useRef<FeedLine[]>([]);
  all.current = lines;
  const post = useCallback((text: string, undo?: FeedLine["undo"]) => {
    setLines((l) => [{ id: next.current++, text, undo }, ...l].slice(0, limit));
  }, [limit]);
  const undo = useCallback(async (id: number) => {
    const line = all.current.find((x) => x.id === id);
    if (!line?.undo) return;
    // Taken off before it runs, so a second press can't undo the same change twice
    all.current = all.current.filter((x) => x.id !== id);
    setLines((l) => l.filter((x) => x.id !== id));
    if ((await line.undo()) === false) setLines((l) => [line, ...l].slice(0, limit));
  }, [limit]);
  const dismiss = useCallback((id: number) => setLines((l) => l.filter((x) => x.id !== id)), []);
  return { lines, post, undo, dismiss };
}
export type Feed = ReturnType<typeof useFeed>;
