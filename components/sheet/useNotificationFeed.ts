"use client";

import { useEffect, useRef } from "react";
import { FEED_LOCAL_EVENT, type FeedEvent } from "@/lib/feedEvent";

const POLL_MS = 2000;
/** After the tab was hidden, only what happened in the last 10 seconds is shown */
const FRESH_MS = 10_000;

/**
 * Asks the adventure's feed for new events and hands each one to `onEvent`, once. The viewer's own rolls come in at once from the
 * roller in this browser (a window event); when the server sends the same step back it is dropped. Never replays old events when a sheet opens.
 * This is not `useFeed` on the mechanics branch, which is the sheet's own list with Undo.
 */
export function useNotificationFeed(adventureId: string | null | undefined, onEvent: (e: FeedEvent) => void) {
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });

  useEffect(() => {
    const seen = new Map<string, number>();
    let held: FeedEvent[] = [];
    let skew = 0; // the server's clock minus this one
    let last: number | null = null;
    let stopped = false;

    const age = (e: FeedEvent) => Date.now() + skew - Date.parse(e.at);
    const deliver = (e: FeedEvent) => {
      if ((seen.get(e.key) ?? 0) >= e.step) return;
      seen.set(e.key, e.step);
      if (seen.size > 400) seen.delete(seen.keys().next().value as string);
      if (!e.notify) return;
      if (document.visibilityState !== "visible") held.push(e);
      else handler.current(e);
    };

    const onLocal = (ev: Event) => deliver((ev as CustomEvent<FeedEvent>).detail);
    window.addEventListener(FEED_LOCAL_EVENT, onLocal);

    const poll = async () => {
      if (!adventureId || stopped) return;
      try {
        const url = `/api/adventures/${adventureId}/feed?${last === null ? "latest=1" : `after=${last}`}`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { latest?: number; events?: FeedEvent[]; now?: string };
        if (data.now) skew = Date.parse(data.now) - Date.now();
        if (last === null) {
          last = data.latest ?? 0; // first load: start from here, never replay
          return;
        }
        for (const e of data.events ?? []) {
          last = Math.max(last, e.id);
          deliver(e);
        }
      } catch {
        /* offline: try again on the next tick */
      }
    };

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const fresh = held.filter((e) => age(e) < FRESH_MS);
      held = [];
      fresh.forEach((e) => handler.current(e));
      void poll();
    };
    document.addEventListener("visibilitychange", onVisible);

    let timer: ReturnType<typeof setInterval> | undefined;
    if (adventureId) {
      void poll();
      timer = setInterval(() => document.visibilityState === "visible" && void poll(), POLL_MS);
    }
    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      window.removeEventListener(FEED_LOCAL_EVENT, onLocal);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [adventureId]);
}
