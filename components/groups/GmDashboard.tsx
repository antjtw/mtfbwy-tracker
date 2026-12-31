"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AdventureDespair } from "@/components/groups/AdventureDespair";
import { VitalGauge } from "@/components/sheet/VitalGauge";
import type { FeedEvent } from "@/lib/feedEvent";
import type { DashHero } from "@/lib/groups/gmOverview";
import { gaugeSummary, KIND_NAME, type VitalKind } from "@/lib/vitals";

const KINDS: VitalKind[] = ["hp", "ar", "wp"];

/** One Hero: their vitals as the same gauges the Hero sheet uses, with Evasion and Conditions. Read only. */
function HeroCard({ h }: { h: DashHero }) {
  return (
    <li className="gmd-card">
      <header className="gmd-card-head">
        <h3><Link href={`/c/${h.id}`}>{h.name}</Link></h3>
        <span className="gmd-player">{h.player}</span>
      </header>
      <div className="gmd-gauges">
        {KINDS.map((k) => (
          <div key={k} className="gmd-g" role="group" aria-label={KIND_NAME[k]}>
            <VitalGauge kind={k} max={h[k].max} used={h[k].used} />
          </div>
        ))}
      </div>
      <dl className="gmd-facts">
        <div><dt>Evasion</dt><dd>{h.evasion}</dd></div>
        <div><dt>Conditions</dt><dd>{h.conditions.length ? h.conditions.join(", ") : "None"}</dd></div>
      </dl>
      <p className="sr-only">{KINDS.map((k) => gaugeSummary(k, h[k].max, h[k].used)).join(". ")}</p>
    </li>
  );
}

/** The adventure's roll feed, newest first. A roll shows its newest step. */
function Feed({ adventureId }: { adventureId: string }) {
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [ready, setReady] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    let stop = false;
    const merge = (incoming: FeedEvent[]) =>
      setEvents((cur) => {
        const byKey = new Map(cur.map((e) => [e.key, e]));
        for (const e of incoming) {
          const old = byKey.get(e.key);
          if (!old || e.step >= old.step) byKey.set(e.key, e);
          last.current = Math.max(last.current, e.id);
        }
        return [...byKey.values()].sort((a, b) => b.id - a.id).slice(0, 200);
      });
    (async () => {
      try {
        const res = await fetch(`/api/adventures/${adventureId}/feed?before=9999999999&limit=60`, { cache: "no-store" });
        if (res.ok) merge(((await res.json()) as { events: FeedEvent[] }).events);
      } catch { /* try again on the next poll */ }
      if (!stop) setReady(true);
    })();
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/adventures/${adventureId}/feed?after=${last.current}`, { cache: "no-store" });
        if (res.ok && !stop) merge(((await res.json()) as { events: FeedEvent[] }).events);
      } catch { /* quiet */ }
    }, 3000);
    return () => { stop = true; clearInterval(t); };
  }, [adventureId]);

  return (
    <section className="gmd-feed" aria-labelledby="gmd-feed-h">
      <h2 id="gmd-feed-h" className="gmd-h">Feed</h2>
      {ready && events.length === 0 && <p className="hint">Nothing has happened yet. Rolls, damage and Despair will appear here.</p>}
      <ol className="gmd-feed-list" aria-live="polite">
        {events.map((e) => (
          <li key={e.key}>
            <p className="gmd-feed-title">{e.title}</p>
            {e.body.length > 0 && <p className="gmd-feed-body">{e.body.map((p, i) => (p.strong ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}</p>}
            <time className="gmd-feed-time" dateTime={e.at}>{new Date(e.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</time>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The Games Master's dashboard for one adventure: every active Hero's vitals, A to Z, with the adventure's feed beside them.
 * Lightweight on purpose. It reads, polls, and changes nothing.
 */
export function GmDashboard({ adventureId, title, initial, despair }: { adventureId: string; title: string; initial: DashHero[]; despair: Record<string, number> }) {
  const [heroes, setHeroes] = useState(initial);
  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/adventures/${adventureId}/dashboard`, { cache: "no-store" });
        if (res.ok) setHeroes(((await res.json()) as { heroes: DashHero[] }).heroes);
      } catch { /* keep what is shown */ }
    }, 3000);
    return () => clearInterval(t);
  }, [adventureId]);

  return (
    <div className="gmd">
      <div className="gmd-main">
        <div className="gmd-top">
          <h1>{title}</h1>
          <AdventureDespair initial={despair} adventureId={adventureId} title={title} />
        </div>
        <section aria-labelledby="gmd-heroes-h">
          <h2 id="gmd-heroes-h" className="gmd-h">Heroes</h2>
          {heroes.length === 0 ? <p className="hint">No Heroes are active in this adventure yet.</p> : <ul className="gmd-cards">{heroes.map((h) => <HeroCard key={h.id} h={h} />)}</ul>}
        </section>
      </div>
      <aside className="gmd-side" aria-label="Feed"><Feed adventureId={adventureId} /></aside>
    </div>
  );
}
