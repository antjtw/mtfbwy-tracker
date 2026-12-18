import Link from "next/link";
import { redirect } from "next/navigation";
import { AdversaryManager } from "@/components/vtt/AdversaryManager";
import { DespairControls } from "@/components/vtt/DespairControls";
import { InScene } from "@/components/vtt/InScene";
import { ScenesManager } from "@/components/vtt/ScenesManager";
import { VitalsTable } from "@/components/vtt/VitalsTable";
import { inScene, listAdversaries } from "@/lib/groups/adversaries";
import { despairHistory, feedSince, logAdventure, vitalsFor } from "@/lib/groups/dashboard";
import { loadAdventure } from "@/lib/groups/loadAdventure";
import { listScenes } from "@/lib/groups/scenes";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Games Master dashboard" };

const VIEWS = [
  { id: "scenes", label: "Scenes", note: "Set up the maps and scenes players move through, then launch them. Coming soon." },
  { id: "inscene", label: "In this scene", note: "" },
  { id: "adversaries", label: "Adversaries", note: "" },
  { id: "environments", label: "Environments", note: "" },
  { id: "vitals", label: "Vitals", note: "Every active Hero at a glance: HP, WP, armour and conditions. Coming soon." },
  { id: "items", label: "Items", note: "Create items and assign them to Heroes. Coming soon." },
  { id: "log", label: "Log", note: "The full record of rolls, spends and changes. Coming soon." },
] as const;

export default async function DashboardPage({ params, searchParams }: { params: Promise<{ id: string; aid: string }>; searchParams: Promise<{ view?: string }> }) {
  const { id, aid } = await params;
  const { view } = await searchParams;
  const { adventure, group, userId } = await loadAdventure(id, aid, `/adventure-groups/${id}/adventures/${aid}/dashboard`);
  if (adventure.viewerRole !== "gm") redirect(`/adventure-groups/${id}/adventures/${aid}`);
  const current = VIEWS.find((v) => v.id === view) ?? VIEWS[0];
  const resting = new Set(adventure.inactiveHeroIds);
  const active = group.heroes.filter((h) => adventure.heroIds.includes(h.heroId) && !resting.has(h.heroId));
  // Despair shows on every view. The first time the Games Master opens the dashboard: 1 per active Hero, as the rules say. After that only they change it.
  let despair = await getStore().despair().catch(() => ({}) as Record<string, number>);
  if (despair[aid] === undefined) {
    const start = active.length;
    await getStore().setDespair(aid, start).catch(() => undefined);
    await logAdventure(aid, userId, "despair", { source: "start", delta: start, value: start });
    despair = { ...despair, [aid]: start };
  }
  const history = current.id === "log" ? await despairHistory(aid) : [];
  const feed = current.id === "log" ? (await feedSince(aid, null, 100).catch(() => [])).reverse() : [];
  const scenes = current.id === "scenes" ? await listScenes(aid).catch(() => []) : [];
  const library = current.id === "adversaries" || current.id === "environments" || current.id === "inscene" ? await listAdversaries(aid, current.id === "adversaries" ? "adversary" : current.id === "environments" ? "environment" : undefined).catch(() => []) : [];
  const live = current.id === "inscene" ? await listScenes(aid).then((all) => all.find((s) => s.live) ?? all[0] ?? null).catch(() => null) : null;
  const placed = live ? await inScene(aid, live.id).catch(() => []) : [];
  const vitals = current.id === "vitals" ? await vitalsFor(active) : [];
  const base = `/adventure-groups/${id}/adventures/${aid}/dashboard`;
  return (
    <main id="main" className="gm-dash">
      <nav className="gm-dash-nav" aria-label="Games Master dashboard">
        <p className="gm-dash-title">{adventure.title}</p>
        <ul>
          {VIEWS.map((v) => (
            <li key={v.id}>
              <Link href={`${base}?view=${v.id}`} aria-current={v.id === current.id ? "page" : undefined}>{v.label}</Link>
            </li>
          ))}
        </ul>
        <Link className="standalone" href={`/adventure-groups/${id}/adventures/${aid}`}>Back to the adventure</Link>
      </nav>
      <section className="gm-dash-main" aria-labelledby="gm-dash-h">
        <DespairControls initial={despair} adventureId={aid} />
        <h1 id="gm-dash-h">{current.label}</h1>
        {current.id === "log" ? (
          <>
            <p className="lede">Everything that has happened in this adventure, newest first. Despair carries over between sessions, and every roll that adds to it is kept here.</p>
            <h2 className="dash-h">Rolls and changes</h2>
            {feed.length === 0 ? <p className="hint">Nothing yet.</p> : (
              <ul className="dash-history">
                {feed.map((e) => (
                  <li key={e.id}>
                    <span>{e.text}</span>
                    <time dateTime={e.at}>{new Date(e.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
                  </li>
                ))}
              </ul>
            )}
            <h2 className="dash-h">Despair history</h2>
            {history.length === 0 ? <p className="hint">Nothing yet.</p> : (
              <ul className="dash-history">
                {history.map((e, i) => (
                  <li key={i}>
                    <span>{e.source === "roll" ? `${e.who} rolled: Despair +${e.delta}` : e.source === "start" ? `Started at ${e.delta}` : `Games Master set it to ${e.value}${e.delta ? ` (${e.delta > 0 ? "+" : ""}${e.delta})` : ""}`}</span>
                    <time dateTime={e.at}>{new Date(e.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : current.id === "scenes" ? (
          <>
            <p className="lede">Maps and places for the game. Launch one and every player&rsquo;s screen switches to it.</p>
            <ScenesManager adventureId={aid} initial={scenes} />
          </>
        ) : current.id === "adversaries" || current.id === "environments" ? (
          <>
            <p className="lede">{current.id === "adversaries" ? "Everything you can put in front of the Heroes. Numbers start from the rules for the type and tier, and every one can be changed. Each adversary here belongs to this adventure." : "Places and hazards that act on their own: a collapsing roof, a burning deck. An environment never waits for the Focus."}</p>
            <AdversaryManager key={current.id} adventureId={aid} kind={current.id === "adversaries" ? "adversary" : "environment"} initial={library} />
          </>
        ) : current.id === "inscene" ? (
          <>
            <p className="lede">The adversaries and environments in the scene players are looking at, each as a mini sheet.</p>
            {live ? <InScene key={live.id} adventureId={aid} scene={{ id: live.id, name: live.name }} heroes={active.length} library={library} initial={placed} /> : <p className="hint">Make a scene first (Scenes), then place adversaries in it here.</p>}
          </>
        ) : current.id === "vitals" ? (
          <>
            <p className="lede">Slots left on each active Hero, lowest first. Mark them for a player who is absent or when something went unaccounted for.</p>
            <VitalsTable adventureId={aid} heroes={[...vitals].sort((a, b) => a.hp.max - a.hp.used - (b.hp.max - b.hp.used))} />
          </>
        ) : (
          <p className="lede">{current.note}</p>
        )}
      </section>
    </main>
  );
}
