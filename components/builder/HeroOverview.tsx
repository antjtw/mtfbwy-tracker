"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeading } from "@/components/PageHeading";
import { cleanTraitArray, computeHero, emptyHero } from "@/lib/hero/engine";
import { tasksFor } from "@/lib/hero/overview";
import type { Hero } from "@/lib/hero/types";

/** "Create your Hero": name it, then work through the build as a task list. Each task is a page of the builder; finishing one comes back here. */
export function HeroOverview({ userId }: { userId: string }) {
  const router = useRouter();
  const storageKey = `mtfbwy-draft-${userId}`;
  const [hero, setHero] = useState<Hero>(emptyHero());
  const [adventure, setAdventure] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const summary = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as { hero?: Hero; adventure?: string };
        if (saved.hero) setHero({ ...emptyHero(), ...saved.hero, traitArray: cleanTraitArray(saved.hero.traitArray) });
        if (typeof saved.adventure === "string") setAdventure(saved.adventure);
      }
    } catch {
      /* no saved draft */
    }
    setLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!loaded) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ hero, adventure }));
    } catch {
      /* private mode: the draft just isn't kept between pages */
    }
  }, [hero, adventure, loaded, storageKey]);

  const tasks = useMemo(() => tasksFor(hero), [hero]);
  const name = hero.identity.name;

  /** Create the Hero from here: the overview is the one place that shows what is still missing */
  async function proceed(e: React.FormEvent) {
    e.preventDefault();
    const missing: string[] = [];
    if (!name.trim()) missing.push("Give your Hero a name");
    for (const t of tasks) if (t.state !== "done") missing.push(`${t.title} is not finished`);
    if (!missing.length) for (const i of computeHero(hero).issues) missing.push(i.message);
    setProblems(missing);
    if (missing.length) return setTimeout(() => summary.current?.focus(), 0);
    setBusy(true);
    try {
      const res = await fetch("/api/my/heroes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hero }) });
      if (res.status === 201) {
        const { id } = (await res.json()) as { id: string };
        try { sessionStorage.removeItem(storageKey); } catch { /* ignore */ }
        return router.push(`/c/${id}`);
      }
      const body = (await res.json().catch(() => ({}))) as { issues?: { message: string }[] };
      setProblems(body.issues?.length ? body.issues.map((i) => i.message) : ["Couldn’t save your Hero. Try again."]);
    } catch {
      setProblems(["Couldn’t reach the server. Check your connection and try again."]);
    } finally {
      setBusy(false);
      setTimeout(() => summary.current?.focus(), 0);
    }
  }

  return (
    <>
      <PageHeading title="Create your Hero" eyebrow="Create your Hero">
        <p className="lede">You’ve taken your first step into a larger world.</p>
      </PageHeading>

      {problems.length > 0 && (
        <div className="error-summary" role="alert" tabIndex={-1} ref={summary}>
          <strong>There’s something to sort first</strong>
          <ul>
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={proceed} noValidate className="stack">
        <div className="field">
          <label htmlFor="hero-name">Name your Hero</label>
          <p className="hint">You can change this later</p>
          <div className={`name-field ${name.trim() ? "ok" : ""}`}>
            <input id="hero-name" value={name} maxLength={80} autoComplete="off" onChange={(e) => setHero((h) => ({ ...h, identity: { ...h.identity, name: e.target.value } }))} />
            {name.trim() && (
              <svg className="name-tick" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="12" fill="currentColor" />
                <path d="M7 12.5l3.2 3.2L17 8.8" fill="none" stroke="#161b20" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
        </div>

        <section aria-labelledby="build-heading" className="task-section">
          <h2 id="build-heading" className="task-heading">Build your Hero</h2>
          <p className="hint">Complete the steps below to build your Hero</p>
          <ol className="task-list">
            {tasks.map((t) => (
              <li key={t.step}>
                {t.titleIsLink ? (
                  <Link href={`/heroes/new/build?step=${t.step}`} className="task-link" aria-describedby={`task-${t.step}`}>
                    {t.title}
                  </Link>
                ) : (
                  <span className="task-link plain">{t.title}</span>
                )}
                <span className={`tag ${t.state === "done" ? "gold" : ""}`}>{t.tag}</span>
                <span className="task-summary" id={`task-${t.step}`}>{t.summary}</span>
                {!t.titleIsLink && (
                  <Link href={`/heroes/new/build?step=${t.step}${t.part && t.part !== "pick" ? `&part=${t.part}` : ""}`} className="task-change">
                    {t.linkText}
                  </Link>
                )}
              </li>
            ))}
            <li>
              <span className="task-link plain">Progress your path (Optional)</span>
              <span className="tag">After creation</span>
              <span className="task-summary">Level up once your Hero is created</span>
            </li>
            <li>
              <span className="task-link plain">Select equipment (Optional)</span>
              <span className="tag">After creation</span>
              <span className="task-summary">Pick a weapon and armour once your Hero is created, and again after each level that opens a higher tier</span>
            </li>
          </ol>
        </section>

        <div className="actions">
          <button className="btn" type="submit" disabled={busy}>{busy ? "Creating…" : "Create Hero"}</button>
        </div>
      </form>
      <p className="section"><Link className="standalone" href="/heroes">Back to my Heroes</Link></p>
    </>
  );
}
