import Link from "next/link";
import { redirect } from "next/navigation";
import { loadAdventure } from "@/lib/groups/loadAdventure";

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
  const { adventure } = await loadAdventure(id, aid, `/adventure-groups/${id}/adventures/${aid}/dashboard`);
  if (adventure.viewerRole !== "gm") redirect(`/adventure-groups/${id}/adventures/${aid}`);
  const current = VIEWS.find((v) => v.id === view) ?? VIEWS[0];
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
        <p className="lede">{current.note}</p>
      </section>
    </main>
  );
}
