"use client";


import { useSyncExternalStore } from "react";

/** The app's small / large boundary: large starts at 769px, so small is 768px and under */
export const SMALL_QUERY = "(max-width: 768px)";

/** True on small screens. The server and the first paint say false; the CSS does the hiding either way, so nothing jumps. */
export function useSmallScreen(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(SMALL_QUERY);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => window.matchMedia(SMALL_QUERY).matches,
    () => false,
  );
}
