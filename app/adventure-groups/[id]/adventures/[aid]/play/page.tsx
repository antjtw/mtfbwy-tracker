import { RollFeed } from "@/components/vtt/RollFeed";
import { loadAdventure } from "@/lib/groups/loadAdventure";

export const dynamic = "force-dynamic";
export const metadata = { title: "Game" };

export default async function PlayPage({ params }: { params: Promise<{ id: string; aid: string }> }) {
  const { id, aid } = await params;
  const { adventure } = await loadAdventure(id, aid, `/adventure-groups/${id}/adventures/${aid}/play`);
  return (
    <main id="main" className="vtt-root">
      <h1 className="sr-only">{adventure.title}: game</h1>
      <section className="vtt-scene" aria-label="Scene">
        <p className="vtt-empty">Scene not loaded yet</p>
      </section>
      <RollFeed adventureId={aid} />
    </main>
  );
}
