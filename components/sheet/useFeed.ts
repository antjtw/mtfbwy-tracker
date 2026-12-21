"use client";

import { useCallback, useRef, useState } from "react";

export interface FeedLine {
  id: number;
  text: string;
  /** Puts back what this line changed. A line without one cannot be undone. */
  undo?: () => void | Promise<void>;
}

/**
 * The sheet's own feed: every automatic change (Willpower marked, a use spent, a state switched on or off) posts a line here,
 * and the latest few can be undone. Lines live only while the sheet is open.
 */
export function useFeed(limit = 4) {
  const [lines, setLines] = useState<FeedLine[]>([]);
  const next = useRef(1);
  const post = useCallback((text: string, undo?: FeedLine["undo"]) => {
    setLines((l) => [{ id: next.current++, text, undo }, ...l].slice(0, limit));
  }, [limit]);
  const undo = useCallback(async (id: number) => {
    let line: FeedLine | undefined;
    setLines((l) => { line = l.find((x) => x.id === id); return l; });
    await line?.undo?.();
    setLines((l) => l.filter((x) => x.id !== id));
  }, []);
  const dismiss = useCallback((id: number) => setLines((l) => l.filter((x) => x.id !== id)), []);
  return { lines, post, undo, dismiss };
}
export type Feed = ReturnType<typeof useFeed>;
