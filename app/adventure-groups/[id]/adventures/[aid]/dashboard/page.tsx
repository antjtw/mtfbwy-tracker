import Link from "next/link";
import { redirect } from "next/navigation";
import { DespairControls } from "@/components/vtt/DespairControls";
import { VitalsTable } from "@/components/vtt/VitalsTable";
import { despairHistory, logAdventure, vitalsFor } from "@/lib/groups/dashboard";
import { loadAdventure } from "@/lib/groups/loadAdventure";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Games Master dashboard" };

const VIEWS = [
  { id: "scenes", label: "Scenes", note: "Set up the maps and scenes players move through, then launch them. Coming soon." },
  { id: "adversaries", label: "Adversaries", note: "A searchable list of adversaries, and a builder for new ones. Coming soon." },
  { id: "environments", label: "Environments", note: "Environments you can place in a scene. Coming soon." },
  { id: "vitals", label: "Vitals", note: "Every active Hero at a glance: HP, WP, armour and conditions. Coming soon." },
  { id: "despair", label: "Despair", note: "Adjust the adventure's Despair pool and see its history. Coming soon." },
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
  let despair: Record<string, number> = {};
  let history: Awaited<ReturnType<typeof despairHistory>> = [];
  if (current.id === "despair") {
    despair = await getStore().despair().catch(() => ({}) as Record<string, number>);
    // The first time the Games Master opens it: 1 Despair per active Hero, as the rules say. After that only they change it.
    if (despair[aid] === undefined) {
      const start = active.length;
      await getStore().setDespair(aid, start).catch(() => undefined);
      await logAdventure(aid, userId, "despair", { source: "start", delta: start, value: start });
      despair = { ...despair, [aid]: start };
    }
    history = await despairHistory(aid);
  }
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
        <h1 id="gm-dash-h">{current.label}</h1>
        {current.id === "despair" ? (
          <>
            <p className="lede">The pool every Hero in this adventure feeds. It carries over between sessions, and every roll that adds Despair is kept below.</p>
            <DespairControls initial={despair} adventureId={aid} />
            <h2 className="dash-h">History</h2>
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
