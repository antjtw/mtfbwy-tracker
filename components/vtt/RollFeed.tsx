"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface Entry {
  id: number;
  at: string;
  kind: string;
  text: string;
}

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** The floating roll feed: one running thread of rolls, marked slots and Despair for everyone in the adventure. Kept in step by polling. */
export function RollFeed({ adventureId, defaultOpen = true }: { adventureId: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [offline, setOffline] = useState(false);
  const last = useRef<number | null>(null);
  const log = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const url = `/api/adventures/${adventureId}/feed${last.current === null ? "" : `?after=${last.current}`}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const { entries: more } = (await res.json()) as { entries: Entry[] };
      setOffline(false);
      if (more.length) {
        last.current = more[more.length - 1].id;
        setEntries((e) => [...e, ...more].slice(-200));
      } else if (last.current === null) last.current = 0;
    } catch {
      setOffline(true);
    }
  }, [adventureId]);

  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 2000);
    const onVis = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries, open]);

  return (
    <aside className={open ? "roll-feed" : "roll-feed closed"} aria-label="Roll feed">
      <header className="roll-feed-head">
        <h2 className="roll-feed-title">Roll feed</h2>
        <button type="button" className="roll-feed-toggle" aria-expanded={open} aria-controls="roll-feed-log" onClick={() => setOpen((o) => !o)}>
          {open ? "Collapse" : "Expand"}
          <span className="sr-only"> the roll feed</span>
        </button>
      </header>
      <div id="roll-feed-log" ref={log} className="roll-feed-log" role="log" aria-live="polite" hidden={!open}>
        {offline ? <p className="hint">Reconnecting…</p> : null}
        {entries.length === 0 && !offline ? <p className="hint">Rolls, spends and results will appear here as the game is played.</p> : null}
        <ul className="roll-feed-list">
          {entries.map((e) => (
            <li key={e.id} className={`roll-feed-item kind-${e.kind}`}>
              <span>{e.text}</span>
              <time dateTime={e.at}>{time(e.at)}</time>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
